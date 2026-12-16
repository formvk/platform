import type { AuthCredentials, AuthSession, AuthUser } from '@platform/types'

/** 注册参数 */
export type RegisterParams = AuthCredentials

/** 注册返回：token、有效期与用户信息 */
export type RegisterResult = AuthSession

/** 登录参数 */
export type LoginParams = AuthCredentials

/** 登录返回 */
export type LoginResult = AuthSession

/** 当前登录用户 */
export type CurrentUserResult = AuthUser

export interface LogoutResult {
  ok: boolean
}
