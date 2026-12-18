import { Injectable } from '@platform/hono'
import { and, eq, gt, lte } from 'drizzle-orm'
import type { DbExecutor } from 'server/db'

import { sessions, users } from './auth.schema'

export interface UserRecord {
  id: number
  email: string
  passwordHash: string
  createdAt: string
}

export interface CreateUserInput {
  email: string
  passwordHash: string
  createdAt: string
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
  passwordHash: users.passwordHash,
  createdAt: users.createdAt,
}

/** 唯一接触 Drizzle 查询的地方，service 只看得到记录结构；Db 由调用方按请求显式传入 */
@Injectable()
export class AuthRepository {
  async findUserById(db: DbExecutor, id: number): Promise<UserRecord | undefined> {
    const [row] = await db.select(userColumns).from(users).where(eq(users.id, id))
    return row
  }

  async findUserByEmail(db: DbExecutor, email: string): Promise<UserRecord | undefined> {
    const [row] = await db.select(userColumns).from(users).where(eq(users.email, email))
    return row
  }

  async createUser(db: DbExecutor, input: CreateUserInput): Promise<UserRecord> {
    const [row] = await db.insert(users).values(input).returning(userColumns)

    if (!row) {
      throw new Error('写入用户后未能读取记录')
    }
    return row
  }

  async createSession(db: DbExecutor, session: SessionRecord): Promise<void> {
    await db.insert(sessions).values(session)
  }

  /** 只返回 token 匹配且未过期的会话 */
  async findValidSession(db: DbExecutor, token: string, now: string): Promise<SessionRecord | undefined> {
    const [row] = await db
      .select({
        token: sessions.token,
        userId: sessions.userId,
        createdAt: sessions.createdAt,
        expiresAt: sessions.expiresAt,
      })
      .from(sessions)
      .where(and(eq(sessions.token, token), gt(sessions.expiresAt, now)))

    return row
  }

  async deleteSession(db: DbExecutor, token: string): Promise<void> {
    await db.delete(sessions).where(eq(sessions.token, token))
  }

  /** 清理已过期会话，避免会话表无限增长 */
  async deleteExpiredSessions(db: DbExecutor, now: string): Promise<void> {
    await db.delete(sessions).where(lte(sessions.expiresAt, now))
  }
}
