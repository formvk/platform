import { runMigrations } from '../db/migrations'
import { sqliteMigrations } from '../db/sqlite/migrations'
import type { SqlDatabase } from '../ports/sql-database'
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
  type SqlRequest,
  type SqlResult,
} from './rpc'

const workerId = crypto.randomUUID()
const channel = new BroadcastChannel(LOCAL_DB_CHANNEL)

/** 只有选主成功、持有 OPFS 数据库的 worker 才非空 */
let database: SqlDatabase | null = null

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

  const reply: PageResponseMessage = { type: 'response', ...(await dispatch(message.request)) }
  port.postMessage(reply)
}

async function handleRpcRequest(message: RpcMessage): Promise<void> {
  // 非 leader 不响应，交给持有数据库的 worker 处理
  if (message.type !== 'rpc-request' || !database) {
    return
  }

  const reply: RpcResponseMessage = { type: 'rpc-response', to: message.from, ...(await execute(message.request)) }
  channel.postMessage(reply)
}

async function dispatch(request: SqlRequest): Promise<SqlResult> {
  // 本 worker 正在打开数据库时先等它完成，避免首屏请求被误判为无 leader
  if (initializing) {
    await initializing
  }

  if (database) {
    return execute(request)
  }

  return forwardToLeader(request)
}

async function execute(request: SqlRequest): Promise<SqlResult> {
  try {
    return { id: request.id, ok: true, rows: await runSql(request) }
  } catch (error) {
    return { id: request.id, ok: false, error: toMessage(error) }
  }
}

async function runSql(request: SqlRequest): Promise<unknown> {
  const current = database

  if (!current) {
    throw new Error('本地数据库尚未就绪')
  }

  switch (request.method) {
    case 'all':
      return current.all(request.sql, request.params)
    case 'get':
      return current.get(request.sql, request.params)
    case 'run':
      await current.run(request.sql, request.params)
      return undefined
    case 'exec':
      await current.exec(request.sql)
      return undefined
  }
}

/** follower：把 SQL 转发给 leader，并在 leader 切换期间重试。 */
async function forwardToLeader(request: SqlRequest): Promise<SqlResult> {
  for (let attempt = 0; attempt < RPC_MAX_ATTEMPTS; attempt += 1) {
    const result = await sendToChannel(request)

    if (result) {
      return result
    }
  }

  return { id: request.id, ok: false, error: '本地数据库暂不可用，请稍后重试' }
}

function sendToChannel(request: SqlRequest): Promise<SqlResult | null> {
  return new Promise(resolve => {
    const finish = (result: SqlResult | null) => {
      clearTimeout(timer)
      channel.removeEventListener('message', onMessage)
      resolve(result)
    }

    const timer = setTimeout(() => finish(null), RPC_ATTEMPT_TIMEOUT)

    function onMessage(event: MessageEvent) {
      const message = event.data as RpcMessage

      if (message.type !== 'rpc-response' || message.to !== workerId || message.id !== request.id) {
        return
      }

      finish(
        message.ok
          ? { id: message.id, ok: true, rows: message.rows }
          : { id: message.id, ok: false, error: message.error }
      )
    }

    channel.addEventListener('message', onMessage)

    const message: RpcRequestMessage = { type: 'rpc-request', from: workerId, request }
    channel.postMessage(message)
  })
}

async function becomeLeader(): Promise<void> {
  const opened = await createOpfsSqlDatabase()
  await runMigrations(opened, sqliteMigrations)
  database = opened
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
