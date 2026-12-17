import type { AuthSession, AuthUser } from '@platform/types'
import type { Clock } from 'server/lib/clock'
import { hashPassword, verifyPassword } from 'server/lib/password'
import { AppError } from 'server/shared/errors'

import type { LoginInput, RegisterInput } from './auth.dto'
import type { AuthRepository } from './auth.repository'

/** 会话有效期：7 天 */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000

export interface AuthServiceDeps {
  repository: AuthRepository
  clock: Clock
  createToken: () => string
}

export interface AuthService {
  register(input: RegisterInput): Promise<AuthSession>
  login(input: LoginInput): Promise<AuthSession>
  getCurrentUser(token: string | undefined): Promise<AuthUser>
  logout(token: string | undefined): Promise<void>
}

/** 纯业务逻辑：不感知 Hono、Drizzle 与 PGlite */
export function createAuthService(deps: AuthServiceDeps): AuthService {
  const { repository, clock, createToken } = deps

  /** 登录与注册成功后签发会话，token 由调用方保存 */
  async function issueSession(user: AuthUser): Promise<AuthSession> {
    const now = clock.now()
    const token = createToken()
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString()

    await repository.createSession({
      token,
      userId: user.id,
      createdAt: now.toISOString(),
      expiresAt,
    })

    return { token, expiresAt, user }
  }

  return {
    async register(input) {
      if (await repository.findUserByEmail(input.email)) {
        throw new AppError('CONFLICT', '该邮箱已注册')
      }

      const user = await repository.createUser({
        email: input.email,
        passwordHash: await hashPassword(input.password),
        createdAt: clock.now().toISOString(),
      })

      return issueSession({ id: user.id, email: user.email })
    },

    async login(input) {
      const user = await repository.findUserByEmail(input.email)
      const passwordMatches = user ? await verifyPassword(input.password, user.passwordHash) : false

      if (!user || !passwordMatches) {
        throw new AppError('UNAUTHORIZED', '邮箱或密码错误')
      }

      return issueSession({ id: user.id, email: user.email })
    },

    async getCurrentUser(token) {
      if (!token) {
        throw new AppError('UNAUTHORIZED', '请先登录')
      }

      const session = await repository.findValidSession(token, clock.now().toISOString())
      const user = session ? await repository.findUserById(session.userId) : undefined

      if (!user) {
        throw new AppError('UNAUTHORIZED', '登录状态已失效，请重新登录')
      }

      return { id: user.id, email: user.email }
    },

    /** 退出登录：token 缺失时视为已退出，不做额外校验 */
    async logout(token) {
      if (token) {
        await repository.deleteSession(token)
      }
    },
  }
}
