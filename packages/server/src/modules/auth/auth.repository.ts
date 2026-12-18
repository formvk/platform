import { Injectable } from '@platform/hono'
import type { UserRole } from '@platform/types'
import { and, count, eq, gt, inArray, isNull, lte } from 'drizzle-orm'
import type { DbExecutor } from 'server/db'

import { sessions, users } from './auth.schema'

export interface UserRecord {
  id: number
  email: string
  username: string
  avatar: string
  passwordHash: string
  role: UserRole
  canCreateTeamWorkspace: boolean
  createdAt: string
}

export interface CreateUserInput {
  email: string
  username: string
  avatar: string
  passwordHash: string
  role: UserRole
  canCreateTeamWorkspace: boolean
  createdAt: string
}

export interface UpdateProfileInput {
  username?: string
  avatar?: string
}

export interface SessionRecord {
  token: string
  userId: number
  createdAt: string
  /** ISO 时间字符串，按字典序可直接与当前时间比较 */
  expiresAt: string
}

const userColumns = {
  id: users.id,
  email: users.email,
  username: users.username,
  avatar: users.avatar,
  passwordHash: users.passwordHash,
  role: users.role,
  canCreateTeamWorkspace: users.canCreateTeamWorkspace,
  createdAt: users.createdAt,
}

/** 唯一接触用户/会话 Drizzle 查询的地方，service 只看得到记录结构；Db 由调用方按请求显式传入 */
@Injectable()
export class AuthRepository {
  async countUsers(db: DbExecutor): Promise<number> {
    const [row] = await db.select({ total: count() }).from(users).where(isNull(users.deletedAt))
    return row?.total ?? 0
  }

  async findUserById(db: DbExecutor, id: number): Promise<UserRecord | undefined> {
    const [row] = await db
      .select(userColumns)
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
    return row
  }

  async findUserByEmail(db: DbExecutor, email: string): Promise<UserRecord | undefined> {
    const [row] = await db
      .select(userColumns)
      .from(users)
      .where(and(eq(users.email, email), isNull(users.deletedAt)))
    return row
  }

  async findUsersByIds(db: DbExecutor, ids: number[]): Promise<UserRecord[]> {
    if (ids.length === 0) {
      return []
    }

    return db
      .select(userColumns)
      .from(users)
      .where(and(inArray(users.id, ids), isNull(users.deletedAt)))
  }

  async createUser(db: DbExecutor, input: CreateUserInput): Promise<UserRecord> {
    const [row] = await db.insert(users).values(input).returning(userColumns)

    if (!row) {
      throw new Error('写入用户后未能读取记录')
    }
    return row
  }

  async updateProfile(db: DbExecutor, id: number, input: UpdateProfileInput): Promise<UserRecord | undefined> {
    const [row] = await db
      .update(users)
      .set(input)
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .returning(userColumns)

    return row
  }

  async updatePassword(db: DbExecutor, id: number, passwordHash: string): Promise<void> {
    await db
      .update(users)
      .set({ passwordHash })
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
  }

  /** 标记删除用户，保留历史数据 */
  async softDeleteUser(db: DbExecutor, id: number, deletedAt: string): Promise<void> {
    await db
      .update(users)
      .set({ deletedAt })
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
  }

  async createSession(db: DbExecutor, session: SessionRecord): Promise<void> {
    await db.insert(sessions).values(session)
  }

  /** 只返回 token 匹配、未过期且未失效的会话 */
  async findValidSession(db: DbExecutor, token: string, now: string): Promise<SessionRecord | undefined> {
    const [row] = await db
      .select({
        token: sessions.token,
        userId: sessions.userId,
        createdAt: sessions.createdAt,
        expiresAt: sessions.expiresAt,
      })
      .from(sessions)
      .where(and(eq(sessions.token, token), gt(sessions.expiresAt, now), isNull(sessions.deletedAt)))

    return row
  }

  /** 退出登录：标记会话失效而不是物理删除 */
  async revokeSession(db: DbExecutor, token: string, deletedAt: string): Promise<void> {
    await db
      .update(sessions)
      .set({ deletedAt })
      .where(and(eq(sessions.token, token), isNull(sessions.deletedAt)))
  }

  async revokeSessionsByUser(db: DbExecutor, userId: number, deletedAt: string): Promise<void> {
    await db
      .update(sessions)
      .set({ deletedAt })
      .where(and(eq(sessions.userId, userId), isNull(sessions.deletedAt)))
  }

  /** 标记过期会话失效，避免会话表无限增长 */
  async revokeExpiredSessions(db: DbExecutor, now: string): Promise<void> {
    await db
      .update(sessions)
      .set({ deletedAt: now })
      .where(and(lte(sessions.expiresAt, now), isNull(sessions.deletedAt)))
  }
}
