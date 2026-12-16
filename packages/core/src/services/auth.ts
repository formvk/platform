import { request } from './request'
import type { CurrentUserResult, LoginParams, LoginResult, LogoutResult, RegisterParams, RegisterResult } from './types'

/** 账号相关接口：模型只依赖这一层，mock 与真实接口的差异由 request 的 adapter 消化 */
export class AuthService {
  register(params: RegisterParams): Promise<RegisterResult> {
    return request.post<RegisterResult>('/auth/register', params).then(response => response.data)
  }

  login(params: LoginParams): Promise<LoginResult> {
    return request.post<LoginResult>('/auth/login', params).then(response => response.data)
  }

  me(): Promise<CurrentUserResult> {
    return request.get<CurrentUserResult>('/auth/me').then(response => response.data)
  }

  logout(): Promise<LogoutResult> {
    return request.post<LogoutResult>('/auth/logout').then(response => response.data)
  }
}

export const authService = new AuthService()
