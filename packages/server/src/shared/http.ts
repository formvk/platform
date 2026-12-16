import type { ApiResponse } from '@platform/types'

/** 成功响应：统一 { code: 0, message, data }，0 与前端 @platform/shared 的 SUCCESS_CODE 对应 */
export function ok<T>(data: T, message = 'ok'): ApiResponse<T> {
  return { code: 0, message, data }
}

/** 失败响应：code 复用 HTTP 状态码，data 默认为 null，需要时带上错误详情 */
export function fail<T = null>(code: number, message: string, data: T | null = null): ApiResponse<T | null> {
  return { code, message, data }
}

/** 读取 Authorization: Bearer <token> 中的 token */
export function readBearerToken(authorization: string | undefined): string | undefined {
  if (!authorization) {
    return undefined
  }

  const [scheme, token] = authorization.split(' ')
  return scheme.toLowerCase() === 'bearer' && token ? token : undefined
}
