import type { PGlite } from '@electric-sql/pglite'
import { eq } from 'drizzle-orm'

import type { UserRecord, UserRepository } from '../../ports/user-repository'
import { createPgliteOrm } from './orm'
import { users } from './schema'

const userColumns = {
  id: users.id,
  email: users.email,
  passwordHash: users.passwordHash,
  createdAt: users.createdAt,
}

export function createPgliteUserRepository(client: PGlite): UserRepository {
  const orm = createPgliteOrm(client)

  return {
    async findById(id: number): Promise<UserRecord | undefined> {
      const [row] = await orm.select(userColumns).from(users).where(eq(users.id, id))
      return row
    },

    async findByEmail(email: string): Promise<UserRecord | undefined> {
      const [row] = await orm.select(userColumns).from(users).where(eq(users.email, email))
      return row
    },

    async create(input): Promise<UserRecord> {
      const [row] = await orm.insert(users).values(input).returning(userColumns)

      if (!row) {
        throw new Error('写入用户后未能读取记录')
      }
      return row
    },
  }
}
