import type {
  AuthCredentials,
  AuthSession,
  AuthUser,
  RegisterCredentials,
  UpdatePasswordParams,
  UpdateProfileParams,
} from '@platform/types'

/** 注册参数：用户名必填，头像可选 */
export type RegisterParams = RegisterCredentials

/** 注册返回：token、有效期与用户信息 */
export type RegisterResult = AuthSession

/** 登录参数 */
export type LoginParams = AuthCredentials

/** 登录返回 */
export type LoginResult = AuthSession

/** 当前登录用户 */
export type CurrentUserResult = AuthUser

/** 修改资料参数 */
export type ProfileParams = UpdateProfileParams

/** 修改资料返回 */
export type ProfileResult = AuthUser

/** 修改密码参数 */
export type PasswordParams = UpdatePasswordParams

export interface PasswordResult {
  ok: boolean
}

export interface LogoutResult {
  ok: boolean
}
