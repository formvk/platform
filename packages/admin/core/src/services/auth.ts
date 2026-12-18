import { request } from './request'
import type { CurrentUserResult, LoginParams, LoginResult, LogoutResult } from './types'

/** 配置后台登录态接口：与 PC / 移动端共用 /auth 接口 */
export class AdminAuthService {
  /** POST /auth/login */
  readonly login = request.createPost<LoginResult, LoginParams>('/auth/login')

  /** GET /auth/me */
  readonly me = request.createGet<CurrentUserResult>('/auth/me')

  /** POST /auth/logout */
  readonly logout = request.createPost<LogoutResult>('/auth/logout')
}

export const adminAuthService = new AdminAuthService()
