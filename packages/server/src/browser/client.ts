/// <reference types="@proj-airi/unplugin-drizzle-orm-migrations/types" />
import { migrate } from '@proj-airi/drizzle-orm-browser-migrator/pglite'
import type { Hono } from 'hono'
import migrations from 'virtual:drizzle-migrations.sql'

import { createServerApp } from '../app'
import { getDb } from '../db'
import type { AuthEnv } from '../middleware/auth'

/** 同 origin 只允许一个标签页持有数据库，用 Web Locks 选主 */
const LOCK_NAME = 'platform-local-server'
/** 非 leader 标签页把请求经 BroadcastChannel 转给 leader */
const CHANNEL_NAME = 'platform-local-server'
/** 等 leader 响应的时长，需覆盖其首次建库与迁移 */
const FORWARD_TIMEOUT = 8_000
/** leader 刚关闭时转发会失败，重新选主后再试一次 */
const MAX_ATTEMPTS = 2

export interface LocalServerRequestInit {
  method: string
  headers: Record<string, string>
  body?: string
}

export interface LocalServerResponse {
  status: number
  body: string
}

interface ForwardRequestMessage {
  type: 'request'
  id: string
  url: string
  init: LocalServerRequestInit
}

interface ForwardResponseMessage {
  type: 'response'
  id: string
  status: number
  body: string
}

type LocalServerMessage = ForwardRequestMessage | ForwardResponseMessage

let appPromise: Promise<Hono<AuthEnv>> | null = null
let role: 'pending' | 'leader' | 'follower' = 'pending'
let election: Promise<void> | null = null

const pending = new Map<string, (response: ForwardResponseMessage) => void>()
const channel = createChannel()

/**
 * 浏览器侧本地服务：Hono 跑在 leader 标签页里，数据库是 IndexedDB 中的 PGlite。
 * 其余标签页只转发请求，避免多个标签同时打开同一个 PGlite 数据库。
 */
export async function requestLocalServer(url: string, init: LocalServerRequestInit): Promise<LocalServerResponse> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    await ensureRole()

    if (role === 'leader') {
      return execute(url, init)
    }

    const forwarded = await forward(url, init)

    if (forwarded) {
      return forwarded
    }

    // leader 可能刚关闭，清掉选主结果后重新竞争
    resetRole()
  }

  throw new Error('本地服务暂不可用，请刷新页面重试')
}

/** 首次请求时选主：抢到锁的标签页建库并常驻，其余标签页作为 follower 转发 */
function ensureRole(): Promise<void> {
  election ??= elect()
  return election
}

async function elect(): Promise<void> {
  if (!channel || !('locks' in navigator)) {
    role = 'leader'
    await ensureApp()
    return
  }

  const acquired = await new Promise<boolean>(resolve => {
    void navigator.locks
      .request(LOCK_NAME, { ifAvailable: true }, async lock => {
        if (!lock) {
          resolve(false)
          return
        }

        role = 'leader'

        try {
          await ensureApp()
          resolve(true)
        } catch (error) {
          console.error('[local-server] 数据库初始化失败', error)
          role = 'pending'
          resolve(false)
          return
        }

        // 占住锁直到页面关闭，锁释放即代表可以重新选主
        await new Promise<never>(() => {})
      })
      .catch((error: unknown) => {
        console.error('[local-server] 选主失败', error)
        resolve(false)
      })
  })

  if (!acquired && role !== 'leader') {
    role = 'follower'
  }
}

function resetRole(): void {
  if (role === 'leader') {
    return
  }

  role = 'pending'
  election = null
}

function ensureApp(): Promise<Hono<AuthEnv>> {
  appPromise ??= createApp().catch((error: unknown) => {
    appPromise = null
    throw error
  })

  return appPromise
}

/** leader 首次请求时建库、跑迁移并装配 Hono */
async function createApp(): Promise<Hono<AuthEnv>> {
  const db = getDb()

  await db.$client.waitReady
  await migrate(db, migrations)

  return createServerApp()
}

async function execute(url: string, init: LocalServerRequestInit): Promise<LocalServerResponse> {
  const app = await ensureApp()
  const response = await app.fetch(
    new Request(`http://local${url}`, {
      method: init.method,
      headers: init.headers,
      body: init.method === 'GET' ? undefined : init.body,
    })
  )

  return { status: response.status, body: await response.text() }
}

/** follower 把请求广播给 leader，超时视为没有 leader */
function forward(url: string, init: LocalServerRequestInit): Promise<LocalServerResponse | null> {
  if (!channel) {
    return Promise.resolve(null)
  }

  const id = crypto.randomUUID()

  return new Promise(resolve => {
    const timer = setTimeout(() => {
      pending.delete(id)
      resolve(null)
    }, FORWARD_TIMEOUT)

    pending.set(id, message => {
      clearTimeout(timer)
      resolve({ status: message.status, body: message.body })
    })

    channel.postMessage({ type: 'request', id, url, init } satisfies ForwardRequestMessage)
  })
}

function createChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) {
    return null
  }

  const instance = new BroadcastChannel(CHANNEL_NAME)
  instance.addEventListener('message', event => {
    void handleMessage(event.data as LocalServerMessage)
  })

  return instance
}

async function handleMessage(message: LocalServerMessage): Promise<void> {
  if (message.type === 'response') {
    pending.get(message.id)?.(message)
    pending.delete(message.id)
    return
  }

  if (role !== 'leader') {
    return
  }

  try {
    const response = await execute(message.url, message.init)
    channel?.postMessage({ type: 'response', id: message.id, ...response } satisfies ForwardResponseMessage)
  } catch (error) {
    console.error('[local-server] 处理转发请求失败', error)
    channel?.postMessage({
      type: 'response',
      id: message.id,
      status: 500,
      body: JSON.stringify({ message: '本地服务处理失败' }),
    } satisfies ForwardResponseMessage)
  }
}
