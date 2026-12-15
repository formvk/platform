import type { GetCurrentUser, LoginUser, LogoutUser, RegisterUser } from '@platform/server'

export const AUTH_USECASES = Symbol('AUTH_USECASES')

export interface AuthUsecases {
  register: RegisterUser
  login: LoginUser
  getCurrentUser: GetCurrentUser
  logout: LogoutUser
}
