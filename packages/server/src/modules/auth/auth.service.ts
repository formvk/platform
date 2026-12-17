import { AppError, Inject, Injectable } from '@platform/hono'
import type { AuthSession, AuthUser } from '@platform/types'
import type { Db } from 'server/db'
import type { Clock } from 'server/lib/clock'
import { ClockSymbol } from 'server/lib/clock'
import { DEFAULT_DATA_SOURCE_ID } from 'server/lib/env'
import { hashPassword, verifyPassword } from 'server/lib/password'
import { SessionTokenSymbol, formatSessionToken } from 'server/lib/token'

import type { LoginInput, RegisterInput } from './auth.dto'
import { AuthRepository } from './auth.repository'

/** 会话有效期：7 天 */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000

/** 纯业务逻辑：不感知 Hono / HTTP，Db 按请求由调用方显式传入并透传给仓储 */
@Injectable()
export class AuthService {
  @Inject(AuthRepository)
  private readonly repository!: AuthRepository

  @Inject(ClockSymbol)
  private readonly clock!: Clock

  @Inject(SessionTokenSymbol)
  private readonly createToken!: () => string

  async register(db: Db, input: RegisterInput, dataSourceId = DEFAULT_DATA_SOURCE_ID): Promise<AuthSession> {
    if (await this.repository.findUserByEmail(db, input.email)) {
      throw new AppError('CONFLICT', '该邮箱已注册')
    }

    const user = await this.repository.createUser(db, {
      email: input.email,
      passwordHash: await hashPassword(input.password),
      createdAt: this.clock.now().toISOString(),
    })

    return this.issueSession(db, dataSourceId, { id: user.id, email: user.email })
  }

  async login(db: Db, input: LoginInput, dataSourceId = DEFAULT_DATA_SOURCE_ID): Promise<AuthSession> {
    const user = await this.repository.findUserByEmail(db, input.email)
    const passwordMatches = user ? await verifyPassword(input.password, user.passwordHash) : false

    if (!user || !passwordMatches) {
      throw new AppError('UNAUTHORIZED', '邮箱或密码错误')
    }

    return this.issueSession(db, dataSourceId, { id: user.id, email: user.email })
  }

  async getCurrentUser(db: Db, token: string | undefined): Promise<AuthUser> {
    if (!token) {
      throw new AppError('UNAUTHORIZED', '请先登录')
    }

    const session = await this.repository.findValidSession(db, token, this.clock.now().toISOString())
    const user = session ? await this.repository.findUserById(db, session.userId) : undefined

    if (!user) {
      throw new AppError('UNAUTHORIZED', '登录状态已失效，请重新登录')
    }

    return { id: user.id, email: user.email }
  }

  /** 退出登录：token 缺失时视为已退出，不做额外校验 */
  async logout(db: Db, token: string | undefined) {
    if (token) {
      await this.repository.deleteSession(db, token)
    }
  }

  /** 登录与注册成功后签发会话，token 绑定当前数据源并由调用方保存 */
  private async issueSession(db: Db, dataSourceId: string, user: AuthUser) {
    const now = this.clock.now()
    const token = formatSessionToken(dataSourceId, this.createToken())
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString()

    await this.repository.createSession(db, {
      token,
      userId: user.id,
      createdAt: now.toISOString(),
      expiresAt,
    })

    return { token, expiresAt, user }
  }
}
