import { runMigrations } from '../db/migrations'
import { sqliteMigrations } from '../db/sqlite/migrations'
import { createLocalApi, type LocalApiHandler, type LocalApiRequest, type LocalApiResponse } from './local-api'
import { createOpfsSqlDatabase } from './opfs-database'
import {
  LOCAL_DB_CHANNEL,
  LOCAL_DB_LOCK,
  RPC_ATTEMPT_TIMEOUT,
  RPC_MAX_ATTEMPTS,
  type PageRequestMessage,
  type PageResponseMessage,
  type RpcMessage,
  type RpcRequestMessage,
  type RpcResponseMessage,
} from './rpc'

const workerId = crypto.randomUUID()
const channel = new BroadcastChannel(LOCAL_DB_CHANNEL)

/** 只有选主成功、持有 OPFS 数据库的 worker 才非空 */
let handleLocalRequest: LocalApiHandler | null = null

/** 本 worker 正在接管数据库（首次选主或 leader 关闭后接管） */
let initializing: Promise<void> | null = null

const scope = self as unknown as DedicatedWorkerGlobalScope

scope.addEventListener('message', event => {
  const port = event.ports[0]

  if (!port) {
    return
  }

  port.onmessage = messageEvent => {
    void handlePageRequest(port, messageEvent.data as PageRequestMessage)
  }
})

// leader 通过 BroadcastChannel 响应其他标签页 worker 的转发请求
channel.addEventListener('message', event => {
  void handleRpcRequest(event.data as RpcMessage)
})

async function handlePageRequest(port: MessagePort, message: PageRequestMessage): Promise<void> {
  if (message.type !== 'request') {
    return
  }

  try {
    const response = await dispatch(message.request)
    const reply: PageResponseMessage = { type: 'response', id: message.id, ok: true, response }
    port.postMessage(reply)
  } catch (error) {
    const reply: PageResponseMessage = { type: 'response', id: message.id, ok: false, error: toMessage(error) }
    port.postMessage(reply)
  }
}

async function handleRpcRequest(message: RpcMessage): Promise<void> {
  if (message.type !== 'rpc-request' || !handleLocalRequest) {
    return
  }

  try {
    const response = await handleLocalRequest(message.request)
    const reply: RpcResponseMessage = { type: 'rpc-response', id: message.id, to: message.from, ok: true, response }
    channel.postMessage(reply)
  } catch (error) {
    const reply: RpcResponseMessage = {
      type: 'rpc-response',
      id: message.id,
      to: message.from,
      ok: false,
      error: toMessage(error),
    }
    channel.postMessage(reply)
  }
}

async function dispatch(request: LocalApiRequest): Promise<LocalApiResponse> {
  // 本 worker 正在打开数据库时先等它完成，避免首屏请求被误判为无 leader
  if (initializing) {
    await initializing
  }

  if (handleLocalRequest) {
    return handleLocalRequest(request)
  }

  return forwardToLeader(request)
}

/** follower：把请求转发给 leader，并在 leader 切换期间重试。 */
async function forwardToLeader(request: LocalApiRequest): Promise<LocalApiResponse> {
  const id = crypto.randomUUID()

  for (let attempt = 0; attempt < RPC_MAX_ATTEMPTS; attempt += 1) {
    const response = await sendToChannel(id, request)

    if (response) {
      return response
    }
  }

  throw new Error('本地数据库暂不可用，请稍后重试')
}

function sendToChannel(id: string, request: LocalApiRequest): Promise<LocalApiResponse | null> {
  return new Promise(resolve => {
    const finish = (response: LocalApiResponse | null) => {
      clearTimeout(timer)
      channel.removeEventListener('message', onMessage)
      resolve(response)
    }

    const timer = setTimeout(() => finish(null), RPC_ATTEMPT_TIMEOUT)

    function onMessage(event: MessageEvent) {
      const message = event.data as RpcMessage

      if (message.type !== 'rpc-response' || message.id !== id || message.to !== workerId) {
        return
      }

      finish(message.ok ? message.response : { status: 500, body: { message: message.error } })
    }

    channel.addEventListener('message', onMessage)

    const message: RpcRequestMessage = { type: 'rpc-request', id, from: workerId, request }
    channel.postMessage(message)
  })
}

async function becomeLeader(): Promise<void> {
  const database = await createOpfsSqlDatabase()
  await runMigrations(database, sqliteMigrations)
  handleLocalRequest = createLocalApi(database)
}

async function start(): Promise<void> {
  // 不支持 Web Locks 时退化为单标签页独占，多标签同时写入不受保护
  if (!('locks' in navigator)) {
    initializing = becomeLeader()
    await initializing
    return
  }

  const acquired = await new Promise<boolean>(resolve => {
    void navigator.locks
      .request(LOCAL_DB_LOCK, { ifAvailable: true }, async lock => {
        if (!lock) {
          resolve(false)
          return
        }

        resolve(true)
        initializing = becomeLeader()
        await initializing
        // 锁在自己被销毁前不会释放
        await new Promise<void>(() => {})
      })
      .catch(error => {
        console.error('[local-db] 初始化本地数据库失败', error)
        resolve(false)
      })
  })

  if (acquired) {
    return
  }

  // follower：排进锁队列，leader 关闭后由本 worker 接管数据库
  void navigator.locks
    .request(LOCAL_DB_LOCK, { mode: 'exclusive' }, async () => {
      initializing = becomeLeader()
      await initializing
      await new Promise<void>(() => {})
    })
    .catch(error => {
      console.error('[local-db] 接管本地数据库失败', error)
    })
}

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

void start()
