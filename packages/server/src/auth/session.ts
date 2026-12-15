import type { AuthSession, AuthUser } from '@platform/types'

import type { Clock } from '../ports/clock'
import type { SessionRepository } from '../ports/session-repository'

/** 会话有效期：7 天 */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000

export interface SessionDeps {
  sessions: SessionRepository
  clock: Clock
  createToken: () => string
}

/** 登录与注册成功后签发会话，token 由调用方保存 */
export async function issueSession(deps: SessionDeps, user: AuthUser): Promise<AuthSession> {
  const now = deps.clock.now()
  const token = deps.createToken()
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString()

  await deps.sessions.create({
    token,
    userId: user.id,
    createdAt: now.toISOString(),
    expiresAt,
  })

  return { token, expiresAt, user }
}
