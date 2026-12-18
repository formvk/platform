/// <reference types="@proj-airi/unplugin-drizzle-orm-migrations/types" />
import { migrate } from '@proj-airi/drizzle-orm-browser-migrator/pglite'
import { AxiosError, CanceledError } from 'axios'
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig, ResponseType } from 'axios'
import type { Hono } from 'hono'
import migrations from 'virtual:drizzle-migrations.sql'

import { createServerApp } from '../app'
import { DEFAULT_DATA_SOURCE_ID, getDataSource, setDataSourceInitializer } from '../db'
import type { AppEnv } from '../shared/context'
import type { LocalServerRequestBody, LocalServerResponseBody } from './body'
import { readLocalServerResponseBody, toFetchBody, toLocalServerRequestBody } from './body'
import { resolveLocalRequestUrl } from './request-url'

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
  body: LocalServerRequestBody
}

export interface LocalServerResponse {
  status: number
  /** 原样带回 Content-Type，axios 侧才能拿到正确的 blob 类型 */
  contentType: string | null
  body: LocalServerResponseBody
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
  contentType: string | null
  body: LocalServerResponseBody
}

type LocalServerMessage = ForwardRequestMessage | ForwardResponseMessage

let appPromise: Promise<Hono<AppEnv>> | null = null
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

function ensureApp(): Promise<Hono<AppEnv>> {
  appPromise ??= createApp().catch((error: unknown) => {
    appPromise = null
    throw error
  })

  return appPromise
}

/**
 * axios 适配器：把请求交给浏览器内的 Hono 应用，PC 与配置后台共用这一份。
 * 与 axios 内置适配器一致地处理 params、timeout、signal 与 validateStatus，响应体仍是统一信封。
 */
export function createLocalServerAdapter(): AxiosAdapter {
  return async config => {
    const result = await withRequestGuard(
      requestLocalServer(resolveLocalRequestUrl(config), {
        method: (config.method ?? 'get').toUpperCase(),
        headers: toRequestHeaders(config.headers),
        body: await toLocalServerRequestBody(config.data),
      }),
      config
    )

    const response: AxiosResponse = {
      data: toResponseData(result, config.responseType),
      status: result.status,
      statusText: 'OK',
      headers: result.contentType ? { 'content-type': result.contentType } : {},
      config,
    }

    const validateStatus = config.validateStatus ?? ((status: number) => status >= 200 && status < 300)

    if (!validateStatus(result.status)) {
      throw new AxiosError(
        `Request failed with status code ${result.status}`,
        result.status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        response
      )
    }

    return response
  }
}

/** 与 axios 内置适配器一致的超时与取消处理：超时抛 ECONNABORTED，signal 中止抛 CanceledError */
function withRequestGuard<T>(task: Promise<T>, config: InternalAxiosRequestConfig): Promise<T> {
  const { timeout, signal } = config

  if (!timeout && !signal) {
    return task
  }

  return new Promise<T>((resolve, reject) => {
    let settled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    function cleanup(): void {
      if (timer) {
        clearTimeout(timer)
      }
      signal?.removeEventListener?.('abort', handleAbort)
    }

    function finish(settle: () => void): void {
      if (settled) {
        return
      }

      settled = true
      cleanup()
      settle()
    }

    function handleAbort(): void {
      finish(() => reject(new CanceledError('canceled', config)))
    }

    if (signal?.aborted) {
      handleAbort()
      return
    }

    if (timeout) {
      timer = setTimeout(() => {
        finish(() => reject(new AxiosError(`timeout of ${timeout}ms exceeded`, AxiosError.ECONNABORTED, config)))
      }, timeout)
    }

    signal?.addEventListener?.('abort', handleAbort, { once: true })

    task.then(
      value => finish(() => resolve(value)),
      error => finish(() => reject(error))
    )
  })
}

/**
 * 按 axios 的 responseType 还原数据：json（默认）交给信封解析，
 * text / blob / arraybuffer 直接返回原始内容，不套信封。
 */
function toResponseData(result: LocalServerResponse, responseType: ResponseType | undefined): unknown {
  const { body } = result

  if (body.kind === 'text') {
    if (responseType === 'text') {
      return body.data
    }

    if (!body.data) {
      return undefined
    }

    try {
      return JSON.parse(body.data)
    } catch {
      throw new Error('响应格式错误')
    }
  }

  if (responseType === 'arraybuffer') {
    return body.data
  }

  if (responseType === 'blob') {
    return new Blob([body.data], result.contentType ? { type: result.contentType } : undefined)
  }

  throw new Error('响应格式错误')
}

/** 去掉值为空的请求头，浏览器内的 Hono 直接塞给 Request */
function toRequestHeaders(headers: InternalAxiosRequestConfig['headers']): Record<string, string> {
  const record = toHeaderRecord(headers)

  return Object.fromEntries(Object.entries(record).filter((entry): entry is [string, string] => entry[1] !== undefined))
}

/** 请求头统一小写，交给浏览器内的 Hono */
function toHeaderRecord(headers: InternalAxiosRequestConfig['headers']): Record<string, string | undefined> {
  const entries = Object.entries(headers.toJSON()) as [string, unknown][]

  return Object.fromEntries(entries.map(([key, value]) => [key.toLowerCase(), toHeaderValue(value)]))
}

function toHeaderValue(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    return value.join(', ')
  }

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value.toString()
  }

  return undefined
}

/** leader 首次请求时建库、跑迁移并装配 Hono；新数据源首次打开也复用同一套浏览器迁移 */
async function createApp(): Promise<Hono<AppEnv>> {
  setDataSourceInitializer(async db => {
    await db.$client.waitReady
    await migrate(db, migrations)
  })
  await getDataSource(DEFAULT_DATA_SOURCE_ID)

  return createServerApp().app
}

async function execute(url: string, init: LocalServerRequestInit): Promise<LocalServerResponse> {
  const app = await ensureApp()
  const response = await app.fetch(
    new Request(`http://local${url}`, {
      method: init.method,
      headers: toFetchHeaders(init),
      body: init.method === 'GET' || init.method === 'HEAD' ? undefined : toFetchBody(init.body),
    })
  )

  return {
    status: response.status,
    contentType: response.headers.get('content-type'),
    body: await readLocalServerResponseBody(response),
  }
}

/** multipart 的 boundary 由浏览器重建，原来的 Content-Type 必须去掉 */
function toFetchHeaders(init: LocalServerRequestInit): Record<string, string> {
  if (init.body.kind !== 'form') {
    return init.headers
  }

  return Object.fromEntries(Object.entries(init.headers).filter(([key]) => key !== 'content-type'))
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
      resolve({ status: message.status, contentType: message.contentType, body: message.body })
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
      contentType: 'application/json',
      body: { kind: 'text', data: JSON.stringify({ code: 500, message: '本地服务处理失败', data: null }) },
    } satisfies ForwardResponseMessage)
  }
}
