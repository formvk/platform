import { join } from 'node:path'

import { sql } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/pglite/migrator'

import { createDb } from '../index'

const MIGRATIONS_ROOT = join(import.meta.dirname, '..', 'migrations')
const GLOBAL_MIGRATIONS = join(MIGRATIONS_ROOT, 'global')
const WORKSPACE_MIGRATIONS = join(MIGRATIONS_ROOT, 'workspace')

test('全局库迁移可重复执行，sessions 与 workspaces 的用户外键约束生效', async () => {
  const db = createDb()

  await migrate(db, { migrationsFolder: GLOBAL_MIGRATIONS })
  await migrate(db, { migrationsFolder: GLOBAL_MIGRATIONS })

  await expect(
    db.execute(sql`
      INSERT INTO sessions (token, user_id, created_at, expires_at)
      VALUES ('token', 999, '2026-01-01T00:00:00.000Z', '2026-01-08T00:00:00.000Z')
    `)
  ).rejects.toThrow()
  await expect(
    db.execute(sql`
      INSERT INTO workspaces (id, type, name, owner_id, created_at)
      VALUES ('ws_1', 1, '测试空间', 999, '2026-01-01T00:00:00.000Z')
    `)
  ).rejects.toThrow()
})

test('工作空间库迁移可重复执行，并种入统计示例数据', async () => {
  const db = createDb()

  await migrate(db, { migrationsFolder: WORKSPACE_MIGRATIONS })
  await migrate(db, { migrationsFolder: WORKSPACE_MIGRATIONS })

  const stats = await db.execute(sql`SELECT users, forms, submissions FROM app_stats WHERE id = 1`)
  expect(stats.rows).toEqual([{ users: 128, forms: 36, submissions: 12048 }])

  const members = await db.execute(sql`SELECT count(*)::int AS total FROM workspace_members`)
  expect(members.rows[0]).toEqual({ total: 0 })
})
