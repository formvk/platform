/** 登录/注册的业务错误码，HTTP 层据此映射状态码 */
export type AuthErrorCode = 'INVALID_INPUT' | 'EMAIL_TAKEN' | 'INVALID_CREDENTIALS' | 'UNAUTHORIZED'

export class AuthError extends Error {
  constructor(
    readonly code: AuthErrorCode,
    message: string
  ) {
    super(message)
    this.name = 'AuthError'
  }
}
