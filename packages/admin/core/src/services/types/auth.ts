import type { AuthCredentials, AuthSession, AuthUser } from '@platform/types'

export type LoginParams = AuthCredentials

export type LoginResult = AuthSession

export type CurrentUserResult = AuthUser

export interface LogoutResult {
  ok: boolean
}
