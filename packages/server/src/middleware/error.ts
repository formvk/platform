import type { ErrorHandler } from 'hono'

import type { AppEnv } from '../shared/context'
import type { AppErrorCode } from '../shared/errors'
import { AppError } from '../shared/errors'
import { fail } from '../shared/http'

/** 业务错误码到 HTTP 状态码的映射，Node 与浏览器共用这一份 */
const STATUS: Record<AppErrorCode, 400 | 401 | 404 | 409> = {
  INVALID_INPUT: 400,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,
  CONFLICT: 409,
}

/** 全局错误处理：业务错误按码返回信封，其余记录日志并统一 500 */
export const errorHandler: ErrorHandler<AppEnv> = (error, context) => {
  if (error instanceof AppError) {
    const status = STATUS[error.code]
    return context.json(fail(status, error.message), status)
  }

  console.error('[server] 未处理异常', error)
  return context.json(fail(500, '服务器内部错误'), 500)
}
