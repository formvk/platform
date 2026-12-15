import type { AuthUser } from '@platform/types'

import { AuthError } from '../auth/errors'
import type { Clock } from '../ports/clock'
import type { SessionRepository } from '../ports/session-repository'
import type { UserRepository } from '../ports/user-repository'

export type GetCurrentUser = (token: string | undefined) => Promise<AuthUser>

export interface GetCurrentUserDeps {
  users: UserRepository
  sessions: SessionRepository
  clock: Clock
}

export function createGetCurrentUser(deps: GetCurrentUserDeps): GetCurrentUser {
  return async token => {
    if (!token) {
      throw new AuthError('UNAUTHORIZED', '请先登录')
    }

    const session = await deps.sessions.findValid(token, deps.clock.now().toISOString())
    const user = session ? await deps.users.findById(session.userId) : undefined

    if (!user) {
      throw new AuthError('UNAUTHORIZED', '登录状态已失效，请重新登录')
    }

    return { id: user.id, email: user.email }
  }
}
