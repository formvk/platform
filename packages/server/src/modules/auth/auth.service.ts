import { AppError, Inject, Injectable } from '@platform/hono'
import { UserRole, WorkspaceRole, WorkspaceType } from '@platform/types'
import type { AuthSession, AuthUser } from '@platform/types'
import type { Db, DbExecutor } from 'server/db'
import { getWorkspaceDb } from 'server/db'
import type { Clock } from 'server/lib/clock'
import { ClockSymbol } from 'server/lib/clock'
import { isSuperAdminEmail } from 'server/lib/env'
import { hashPassword, verifyPassword } from 'server/lib/password'
import { SessionTokenSymbol, WorkspaceIdSymbol } from 'server/lib/token'
import { MembersRepository } from 'server/modules/workspaces/members/members.repository'
import { WorkspaceRepository } from 'server/modules/workspaces/workspace/workspace.repository'

import type { LoginInput, RegisterInput, UpdatePasswordInput, UpdateProfileInput } from './auth.dto'
import { AuthRepository } from './auth.repository'
import type { UserRecord } from './auth.repository'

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

/** 纯业务逻辑：不感知 Hono / HTTP，全局库 Db 按请求由调用方显式传入并透传给仓储 */
@Injectable()
export class AuthService {
  @Inject(AuthRepository)
  private readonly repository!: AuthRepository

  @Inject(WorkspaceRepository)
  private readonly workspaces!: WorkspaceRepository

  @Inject(MembersRepository)
  private readonly members!: MembersRepository

  @Inject(ClockSymbol)
  private readonly clock!: Clock

  @Inject(SessionTokenSymbol)
  private readonly createToken!: () => string

  @Inject(WorkspaceIdSymbol)
  private readonly createWorkspaceId!: () => string

  /** 登录失败计数（内存级基础限流），按邮箱隔离 */
  private readonly loginFailures = new Map<string, { count: number; startedAt: number }>()

  async register(db: Db, input: RegisterInput): Promise<AuthSession> {
    const passwordHash = await hashPassword(input.password)
    const now = this.clock.now().toISOString()

    let created: { user: AuthUser; token: string; expiresAt: string }

    try {
      created = await db.transaction(async tx => {
        if (await this.repository.findUserByEmail(tx, input.email)) {
          throw new AppError('CONFLICT', '该邮箱已注册')
        }

        const totalUsers = await this.repository.countUsers(tx)
        const role = totalUsers === 0 || isSuperAdminEmail(input.email) ? UserRole.SuperAdmin : UserRole.User
        const user = await this.repository.createUser(tx, {
          email: input.email,
          username: input.username,
          avatar: input.avatar ?? '',
          passwordHash,
          role,
          canCreateTeamWorkspace: false,
          createdAt: now,
        })
        const workspace = await this.workspaces.create(tx, {
          id: this.createWorkspaceId(),
          type: WorkspaceType.Personal,
          name: `${user.username || user.email} 的个人空间`,
          ownerId: user.id,
          createdAt: now,
        })
        const authUser = toAuthUser(user, workspace.id)
        const session = await this.issueSession(tx, authUser)

        return { user: authUser, token: session.token, expiresAt: session.expiresAt }
      })
    } catch (error) {
      // 并发注册时唯一约束可能先于上面的查询触发，统一映射成 409
      if (isUniqueViolation(error)) {
        throw new AppError('CONFLICT', '该邮箱已注册')
      }

      throw error
    }

    try {
      // 个人空间库首次打开时自动迁移，并写入 owner 成员行
      const workspaceDb = await getWorkspaceDb(created.user.personalWorkspaceId)
      await this.members.addMember(workspaceDb, {
        userId: created.user.id,
        role: WorkspaceRole.Owner,
        joinedAt: now,
      })
    } catch (error) {
      // 空间库初始化失败时标记回滚全局库里的用户、会话与空间元信息，避免留下无可用空间的账号
      const deletedAt = this.clock.now().toISOString()
      await db
        .transaction(async tx => {
          await this.repository.softDeleteUser(tx, created.user.id, deletedAt)
          await this.repository.revokeSessionsByUser(tx, created.user.id, deletedAt)
          await this.workspaces.softDeleteById(tx, created.user.personalWorkspaceId, deletedAt)
        })
        .catch(() => undefined)
      throw error
    }

    return { token: created.token, expiresAt: created.expiresAt, user: created.user }
  }

  async login(db: Db, input: LoginInput): Promise<AuthSession> {
    this.assertLoginAllowed(input.email)

    const user = await this.repository.findUserByEmail(db, input.email)

    if (!user) {
      await verifyPassword(input.password, await getDummyPasswordHash())
      this.recordLoginFailure(input.email)
      throw new AppError('UNAUTHORIZED', '邮箱或密码错误')
    }

    const passwordMatches = await verifyPassword(input.password, user.passwordHash)

    if (!passwordMatches) {
      this.recordLoginFailure(input.email)
      throw new AppError('UNAUTHORIZED', '邮箱或密码错误')
    }

    this.loginFailures.delete(input.email)
    const workspace = await this.workspaces.findPersonalByOwner(db, user.id)

    if (!workspace) {
      throw new AppError('UNAUTHORIZED', '登录状态已失效，请重新登录')
    }

    return this.issueSession(db, toAuthUser(user, workspace.id))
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

    const workspace = await this.workspaces.findPersonalByOwner(db, user.id)

    if (!workspace) {
      throw new AppError('UNAUTHORIZED', '登录状态已失效，请重新登录')
    }

    return toAuthUser(user, workspace.id)
  }

  /** 修改当前用户资料：用户名与头像均可单独修改 */
  async updateProfile(db: Db, userId: number, input: UpdateProfileInput): Promise<AuthUser> {
    const user = await this.repository.findUserById(db, userId)

    if (!user) {
      throw new AppError('NOT_FOUND', '用户不存在')
    }

    const patch: { username?: string; avatar?: string } = {}

    if (input.username !== undefined) {
      patch.username = input.username
    }

    if (input.avatar !== undefined) {
      patch.avatar = input.avatar
    }

    if (Object.keys(patch).length === 0) {
      throw new AppError('INVALID_INPUT', '请提供要修改的资料')
    }

    const updated = await this.repository.updateProfile(db, userId, patch)

    if (!updated) {
      throw new AppError('NOT_FOUND', '用户不存在')
    }

    const workspace = await this.workspaces.findPersonalByOwner(db, userId)

    if (!workspace) {
      throw new AppError('UNAUTHORIZED', '登录状态已失效，请重新登录')
    }

    return toAuthUser(updated, workspace.id)
  }

  /** 修改密码：先校验当前密码，再写入新密码摘要 */
  async changePassword(db: Db, userId: number, input: UpdatePasswordInput): Promise<{ ok: boolean }> {
    const user = await this.repository.findUserById(db, userId)

    if (!user) {
      throw new AppError('NOT_FOUND', '用户不存在')
    }

    const currentMatches = await verifyPassword(input.currentPassword, user.passwordHash)

    if (!currentMatches) {
      throw new AppError('INVALID_INPUT', '当前密码不正确')
    }

    const sameAsCurrent = await verifyPassword(input.newPassword, user.passwordHash)

    if (sameAsCurrent) {
      throw new AppError('INVALID_INPUT', '新密码不能与当前密码相同')
    }

    const passwordHash = await hashPassword(input.newPassword)
    await this.repository.updatePassword(db, userId, passwordHash)

    return { ok: true }
  }

  /** 退出登录：token 缺失时视为已退出，不做额外校验 */
  async logout(db: Db, token: string | undefined) {
    if (token) {
      await this.repository.revokeSession(db, token, this.clock.now().toISOString())
    }
  }

  /** 登录与注册成功后签发会话，token 不绑定工作空间，由请求头或默认个人空间决定上下文 */
  private async issueSession(db: DbExecutor, user: AuthUser) {
    const now = this.clock.now()
    const token = this.createToken()
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString()

    // 签发新会话时顺带标记过期会话失效
    await this.repository.revokeExpiredSessions(db, now.toISOString())
    await this.repository.createSession(db, {
      token,
      userId: user.id,
      createdAt: now.toISOString(),
      expiresAt,
    })

    return { token, expiresAt, user }
  }
}

/** 把用户记录与个人空间 id 映射成接口返回的 AuthUser */
function toAuthUser(user: UserRecord, personalWorkspaceId: string): AuthUser {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    avatar: user.avatar,
    role: user.role,
    canCreateTeamWorkspace: user.canCreateTeamWorkspace,
    personalWorkspaceId,
  }
}

/** PostgreSQL 唯一约束冲突错误码 */
function isUniqueViolation(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === '23505'
}
