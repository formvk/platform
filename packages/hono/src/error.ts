import type { ErrorHandler, NotFoundHandler } from 'hono'

import type { AppErrorCode } from './errors'
import { AppError } from './errors'
import { fail } from './http'

/** 业务错误码到 HTTP 状态码的映射，Node 与浏览器共用这一份 */
const STATUS: Record<AppErrorCode, 400 | 401 | 403 | 404 | 409 | 429 | 503> = {
  INVALID_INPUT: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  TOO_MANY_REQUESTS: 429,
  SERVICE_UNAVAILABLE: 503,
}

/** 全局错误处理：业务错误按码返回信封，其余记录日志并统一 500 */
export const errorHandler: ErrorHandler = (error, context) => {
  if (error instanceof AppError) {
    const status = STATUS[error.code]
    return context.json(fail(status, error.message), status)
  }

  console.error('[server] 未处理异常', error)
  return context.json(fail(500, '服务器内部错误'), 500)
}

/** 未命中路由（含方法不匹配）统一返回 404 信封，避免 Hono 默认纯文本响应破坏接口约定 */
export const notFoundHandler: NotFoundHandler = context => context.json(fail(404, '接口不存在'), 404)
