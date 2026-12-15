import type { AuthCredentials, AuthSession } from '@platform/types'

import { AuthError } from '../auth/errors'
import { hashPassword } from '../auth/password'
import type { SessionDeps } from '../auth/session'
import { issueSession } from '../auth/session'
import { EMAIL_PATTERN, MIN_PASSWORD_LENGTH, normalizeEmail } from '../auth/validation'
import type { UserRepository } from '../ports/user-repository'

export type RegisterUser = (credentials: AuthCredentials) => Promise<AuthSession>

export interface RegisterUserDeps extends SessionDeps {
  users: UserRepository
}

export function createRegisterUser(deps: RegisterUserDeps): RegisterUser {
  return async credentials => {
    const email = normalizeEmail(credentials.email)

    if (!EMAIL_PATTERN.test(email)) {
      throw new AuthError('INVALID_INPUT', '请输入有效的邮箱地址')
    }

    if (credentials.password.length < MIN_PASSWORD_LENGTH) {
      throw new AuthError('INVALID_INPUT', `密码至少 ${MIN_PASSWORD_LENGTH} 位`)
    }

    if (await deps.users.findByEmail(email)) {
      throw new AuthError('EMAIL_TAKEN', '该邮箱已注册')
    }

    const user = await deps.users.create({
      email,
      passwordHash: await hashPassword(credentials.password),
      createdAt: deps.clock.now().toISOString(),
    })

    return issueSession(deps, { id: user.id, email: user.email })
  }
}
