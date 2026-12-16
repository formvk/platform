/** 业务错误码，HTTP 层（middleware/error.ts）负责映射成状态码 */
export type AppErrorCode = 'INVALID_INPUT' | 'UNAUTHORIZED' | 'CONFLICT' | 'NOT_FOUND'

/** service 只抛这个错误，不感知 Hono 与状态码 */
export class AppError extends Error {
  constructor(
    readonly code: AppErrorCode,
    message: string
  ) {
    super(message)
    this.name = 'AppError'
  }
}
