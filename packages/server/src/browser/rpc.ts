import type { SqlParameter } from '../ports/sql-database'

/** 同一浏览器下各标签页 worker 之间选主与转发的通道 */
export const LOCAL_DB_CHANNEL = 'platform-local-db'

/** 同一时刻只允许一个 worker 持有 OPFS 数据库 */
export const LOCAL_DB_LOCK = 'platform-local-db-lock'

/** follower 单次等待 leader 应答的时长（毫秒） */
export const RPC_ATTEMPT_TIMEOUT = 1000

/** follower 等待 leader 就绪的最大尝试次数，覆盖 leader 关闭后的重新选主 */
export const RPC_MAX_ATTEMPTS = 5

/** 页面等待 worker 应答的时长（毫秒），需大于 follower 的转发总时长 */
export const PAGE_REQUEST_TIMEOUT = 12000

export type SqlMethod = 'all' | 'get' | 'run' | 'exec'

/** 容器里的 Nest 需要执行的一条 SQL，id 由容器分配，用于回填结果 */
export interface SqlRequest {
  id: string
  method: SqlMethod
  sql: string
  params?: SqlParameter[]
}

export type SqlResult = { id: string; ok: true; rows?: unknown } | { id: string; ok: false; error: string }

export interface PageRequestMessage {
  type: 'request'
  request: SqlRequest
}

export type PageResponseMessage = { type: 'response' } & SqlResult

export interface RpcRequestMessage {
  type: 'rpc-request'
  from: string
  request: SqlRequest
}

export type RpcResponseMessage = { type: 'rpc-response'; to: string } & SqlResult

export type RpcMessage = RpcRequestMessage | RpcResponseMessage
