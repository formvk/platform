import { eq } from 'drizzle-orm'

import type { SqlDatabase } from '../../ports/sql-database'
import type { UserRecord, UserRepository } from '../../ports/user-repository'
import { createSqliteOrm } from './orm'
import { users } from './schema'

const userColumns = {
  id: users.id,
  email: users.email,
  passwordHash: users.passwordHash,
  createdAt: users.createdAt,
}

export function createSqliteUserRepository(db: SqlDatabase): UserRepository {
  const orm = createSqliteOrm(db)

  const findByEmail = async (email: string): Promise<UserRecord | undefined> => {
    const [row] = await orm.select(userColumns).from(users).where(eq(users.email, email))
    return row
  }

  return {
    async findById(id: number): Promise<UserRecord | undefined> {
      const [row] = await orm.select(userColumns).from(users).where(eq(users.id, id))
      return row
    },

    findByEmail,

    async create(input): Promise<UserRecord> {
      await orm.insert(users).values(input)

      const row = await findByEmail(input.email)
      if (!row) {
        throw new Error('写入用户后未能读取记录')
      }
      return row
    },
  }
}
