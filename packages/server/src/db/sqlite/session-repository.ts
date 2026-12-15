import { and, eq, gt } from 'drizzle-orm'

import type { SessionRepository } from '../../ports/session-repository'
import type { SqlDatabase } from '../../ports/sql-database'
import { createSqliteOrm } from './orm'
import { sessions } from './schema'

export function createSqliteSessionRepository(db: SqlDatabase): SessionRepository {
  const orm = createSqliteOrm(db)

  return {
    async create(session): Promise<void> {
      await orm.insert(sessions).values(session)
    },

    async findValid(token: string, now: string) {
      const [row] = await orm
        .select({
          token: sessions.token,
          userId: sessions.userId,
          createdAt: sessions.createdAt,
          expiresAt: sessions.expiresAt,
        })
        .from(sessions)
        .where(and(eq(sessions.token, token), gt(sessions.expiresAt, now)))

      return row
    },

    async deleteByToken(token: string): Promise<void> {
      await orm.delete(sessions).where(eq(sessions.token, token))
    },
  }
}
