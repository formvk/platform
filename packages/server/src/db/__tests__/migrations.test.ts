import { join } from 'node:path'

import { sql } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { expect, test } from 'vite-plus/test'

import { createDb } from '../index'

/** 迁移 SQL 由 drizzle-kit 生成，Node 与浏览器共用同一组文件 */
const MIGRATIONS_FOLDER = join(import.meta.dirname, '..', 'migrations')

test('迁移可重复执行，并种入概览数据', async () => {
  const db = createDb()

  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER })
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER })

  const result = await db.execute(sql`SELECT users, forms, submissions FROM app_stats WHERE id = 1`)

  expect(result.rows).toEqual([{ users: 128, forms: 36, submissions: 12048 }])
})

test('sessions 的 user_id 外键约束生效', async () => {
  const db = createDb()
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER })

  await expect(
    db.execute(sql`
      INSERT INTO sessions (token, user_id, created_at, expires_at)
      VALUES ('token', 999, '2026-01-01T00:00:00.000Z', '2026-01-08T00:00:00.000Z')
    `)
  ).rejects.toThrow()
})
