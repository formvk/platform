import { request } from './request'
import type {
  CurrentUserResult,
  LoginParams,
  LoginResult,
  LogoutResult,
  PasswordParams,
  PasswordResult,
  ProfileParams,
  ProfileResult,
  RegisterParams,
  RegisterResult,
} from './types'

/** 账号相关接口：用 createXxx 声明，直接返回信封里的业务数据 */
export class AuthService {
  /** POST /auth/register */
  readonly register = request.createPost<RegisterResult, RegisterParams>('/auth/register')

  /** POST /auth/login */
  readonly login = request.createPost<LoginResult, LoginParams>('/auth/login')

  /** GET /auth/me */
  readonly me = request.createGet<CurrentUserResult>('/auth/me')

  /** PATCH /auth/profile */
  readonly updateProfile = request.createPatch<ProfileResult, ProfileParams>('/auth/profile')

  /** PATCH /auth/password */
  readonly updatePassword = request.createPatch<PasswordResult, PasswordParams>('/auth/password')

  /** POST /auth/logout */
  readonly logout = request.createPost<LogoutResult>('/auth/logout')
}

export const authService = new AuthService()
