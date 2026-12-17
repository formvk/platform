import { and, eq, gt } from 'drizzle-orm'
import type { Db } from 'server/db'
import { getDb } from 'server/db'
import { Injectable } from 'server/decorators'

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

/** 唯一接触 Drizzle 查询的地方，service 只看得到记录结构 */
@Injectable()
export class AuthRepository {
  private readonly db: Db

  constructor(db: Db = getDb()) {
    this.db = db
  }

  async findUserById(id: number): Promise<UserRecord | undefined> {
    const [row] = await this.db.select(userColumns).from(users).where(eq(users.id, id))
    return row
  }

  async findUserByEmail(email: string): Promise<UserRecord | undefined> {
    const [row] = await this.db.select(userColumns).from(users).where(eq(users.email, email))
    return row
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const [row] = await this.db.insert(users).values(input).returning(userColumns)

    if (!row) {
      throw new Error('写入用户后未能读取记录')
    }
    return row
  }

  async createSession(session: SessionRecord): Promise<void> {
    await this.db.insert(sessions).values(session)
  }

  /** 只返回 token 匹配且未过期的会话 */
  async findValidSession(token: string, now: string): Promise<SessionRecord | undefined> {
    const [row] = await this.db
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

  async deleteSession(token: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.token, token))
  }
}
