/** 登录/注册请求体 */
export interface AuthCredentials {
  email: string
  password: string
}

export interface AuthUser {
  id: number
  email: string
}

/** 登录或注册成功后返回的会话，前端保存 token 并随请求头回传 */
export interface AuthSession {
  token: string
  expiresAt: string
  user: AuthUser
}
