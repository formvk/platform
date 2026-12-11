import type { LocalApiRequest, LocalApiResponse } from './local-api'

/** Service Worker 转发给页面的消息类型 */
export const LOCAL_API_REQUEST = 'platform-local-api-request'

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

/** Service Worker 等待页面应答的时长（毫秒），需大于页面侧超时 */
export const SW_REQUEST_TIMEOUT = 16000

export interface PageRequestMessage {
  type: 'request'
  id: string
  request: LocalApiRequest
}

export type PageResponseMessage =
  | { type: 'response'; id: string; ok: true; response: LocalApiResponse }
  | { type: 'response'; id: string; ok: false; error: string }

export interface RpcRequestMessage {
  type: 'rpc-request'
  id: string
  from: string
  request: LocalApiRequest
}

export type RpcResponseMessage =
  | { type: 'rpc-response'; id: string; to: string; ok: true; response: LocalApiResponse }
  | { type: 'rpc-response'; id: string; to: string; ok: false; error: string }

export type RpcMessage = RpcRequestMessage | RpcResponseMessage
