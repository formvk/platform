import { request } from './request'
import type { CurrentUserResult, LoginParams, LoginResult, LogoutResult, RegisterParams, RegisterResult } from './types'

/** 账号相关接口：用 createXxx 声明，直接返回信封里的业务数据 */
export class AuthService {
  /** POST /auth/register */
  readonly register = request.createPost<RegisterResult, RegisterParams>('/auth/register')

  /** POST /auth/login */
  readonly login = request.createPost<LoginResult, LoginParams>('/auth/login')

  /** GET /auth/me */
  readonly me = request.createGet<CurrentUserResult>('/auth/me')

  /** POST /auth/logout */
  readonly logout = request.createPost<LogoutResult>('/auth/logout')
}

export const authService = new AuthService()
