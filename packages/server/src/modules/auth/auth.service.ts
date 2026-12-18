import { AppError, Inject, Injectable } from '@platform/hono'
import type { AuthSession, AuthUser } from '@platform/types'
import type { Db, DbExecutor } from 'server/db'
import type { Clock } from 'server/lib/clock'
import { ClockSymbol } from 'server/lib/clock'
import { DEFAULT_DATA_SOURCE_ID } from 'server/lib/env'
import { hashPassword, verifyPassword } from 'server/lib/password'
import { SessionTokenSymbol, formatSessionToken } from 'server/lib/token'

import type { LoginInput, RegisterInput } from './auth.dto'
import { AuthRepository } from './auth.repository'

/** 会话有效期：7 天 */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000
/** 同一账号连续登录失败次数上限与统计窗口 */
const MAX_LOGIN_FAILURES = 10
const LOGIN_FAILURE_WINDOW_MS = 15 * 60 * 1000

let dummyPasswordHash: Promise<string> | undefined

/** 用户不存在时也执行一次同等代价的哈希校验，降低通过响应时间枚举邮箱的风险 */
function getDummyPasswordHash(): Promise<string> {
  dummyPasswordHash ??= hashPassword('dummy-password-for-timing')
  return dummyPasswordHash
}

/** 纯业务逻辑：不感知 Hono / HTTP，Db 按请求由调用方显式传入并透传给仓储 */
@Injectable()
export class AuthService {
  @Inject(AuthRepository)
  private readonly repository!: AuthRepository

  @Inject(ClockSymbol)
  private readonly clock!: Clock

  @Inject(SessionTokenSymbol)
  private readonly createToken!: () => string

  /** 登录失败计数（内存级基础限流），按数据源 + 邮箱隔离 */
  private readonly loginFailures = new Map<string, { count: number; startedAt: number }>()

  async register(db: Db, input: RegisterInput, dataSourceId = DEFAULT_DATA_SOURCE_ID): Promise<AuthSession> {
    const passwordHash = await hashPassword(input.password)

    try {
      // 建用户与签发会话放在同一事务，任一步失败都不会留下无会话用户
      return await db.transaction(async tx => {
        if (await this.repository.findUserByEmail(tx, input.email)) {
          throw new AppError('CONFLICT', '该邮箱已注册')
        }

        const user = await this.repository.createUser(tx, {
          email: input.email,
          passwordHash,
          createdAt: this.clock.now().toISOString(),
        })

        return this.issueSession(tx, dataSourceId, { id: user.id, email: user.email })
      })
    } catch (error) {
      // 并发注册时唯一约束可能先于上面的查询触发，统一映射成 409
      if (isUniqueViolation(error)) {
        throw new AppError('CONFLICT', '该邮箱已注册')
      }

      throw error
    }
  }

  async login(db: Db, input: LoginInput, dataSourceId = DEFAULT_DATA_SOURCE_ID): Promise<AuthSession> {
    const failureKey = `${dataSourceId}:${input.email}`
    this.assertLoginAllowed(failureKey)

    const user = await this.repository.findUserByEmail(db, input.email)

    if (!user) {
      await verifyPassword(input.password, await getDummyPasswordHash())
      this.recordLoginFailure(failureKey)
      throw new AppError('UNAUTHORIZED', '邮箱或密码错误')
    }

    const passwordMatches = await verifyPassword(input.password, user.passwordHash)

    if (!passwordMatches) {
      this.recordLoginFailure(failureKey)
      throw new AppError('UNAUTHORIZED', '邮箱或密码错误')
    }

    this.loginFailures.delete(failureKey)
    return this.issueSession(db, dataSourceId, { id: user.id, email: user.email })
  }

  private assertLoginAllowed(key: string): void {
    const record = this.loginFailures.get(key)

    if (!record) {
      return
    }

    if (this.clock.now().getTime() - record.startedAt > LOGIN_FAILURE_WINDOW_MS) {
      this.loginFailures.delete(key)
      return
    }

    if (record.count >= MAX_LOGIN_FAILURES) {
      throw new AppError('TOO_MANY_REQUESTS', '登录失败次数过多，请稍后再试')
    }
  }

  private recordLoginFailure(key: string): void {
    const now = this.clock.now().getTime()
    const record = this.loginFailures.get(key)

    if (!record || now - record.startedAt > LOGIN_FAILURE_WINDOW_MS) {
      this.loginFailures.set(key, { count: 1, startedAt: now })
      this.pruneLoginFailures()
      return
    }

    record.count += 1
  }

  /** 限制内存计数表规模，避免大量随机邮箱把表撑大 */
  private pruneLoginFailures(): void {
    const limit = 1_000

    while (this.loginFailures.size > limit) {
      const oldest = this.loginFailures.keys().next().value

      if (oldest === undefined) {
        return
      }

      this.loginFailures.delete(oldest)
    }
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
  private async issueSession(db: DbExecutor, dataSourceId: string, user: AuthUser) {
    const now = this.clock.now()
    const token = formatSessionToken(dataSourceId, this.createToken())
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString()

    // 签发新会话时顺带清理该数据源下已过期会话
    await this.repository.deleteExpiredSessions(db, now.toISOString())
    await this.repository.createSession(db, {
      token,
      userId: user.id,
      createdAt: now.toISOString(),
      expiresAt,
    })

    return { token, expiresAt, user }
  }
}

/** PostgreSQL 唯一约束冲突错误码 */
function isUniqueViolation(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === '23505'
}
