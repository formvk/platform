import type { AuthCredentials, AuthSession } from '@platform/types'

import { AuthError } from '../auth/errors'
import { verifyPassword } from '../auth/password'
import { issueSession } from '../auth/session'
import { EMAIL_PATTERN, normalizeEmail } from '../auth/validation'
import type { RegisterUserDeps } from './register-user'

export type LoginUser = (credentials: AuthCredentials) => Promise<AuthSession>

/** 登录与注册依赖相同的仓储、时钟与 token 生成器 */
export type LoginUserDeps = RegisterUserDeps

export function createLoginUser(deps: LoginUserDeps): LoginUser {
  return async credentials => {
    const email = normalizeEmail(credentials.email)
    const user = EMAIL_PATTERN.test(email) ? await deps.users.findByEmail(email) : undefined
    const passwordMatches = user ? await verifyPassword(credentials.password, user.passwordHash) : false

    if (!user || !passwordMatches) {
      throw new AuthError('INVALID_CREDENTIALS', '邮箱或密码错误')
    }

    return issueSession(deps, { id: user.id, email: user.email })
  }
}
