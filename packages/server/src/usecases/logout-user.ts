import type { SessionRepository } from '../ports/session-repository'

export type LogoutUser = (token: string | undefined) => Promise<void>

/** 退出登录：token 缺失时视为已退出，不做额外校验 */
export function createLogoutUser(sessions: SessionRepository): LogoutUser {
  return async token => {
    if (token) {
      await sessions.deleteByToken(token)
    }
  }
}
