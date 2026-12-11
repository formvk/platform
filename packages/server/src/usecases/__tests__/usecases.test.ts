import { expect, test } from 'vite-plus/test'

import { runMigrations } from '../../db/migrations'
import { sqliteMigrations } from '../../db/sqlite/migrations'
import { createSqliteStatsRepository } from '../../db/sqlite/stats-repository'
import { createNodeSqliteDatabase } from '../../node/sqlite-database'
import { createGetAdminSummary } from '../get-admin-summary'
import { createGetGreeting } from '../get-greeting'

test('createGetGreeting 使用注入的时钟生成时间', () => {
  const getGreeting = createGetGreeting({
    now: () => new Date('2026-01-01T00:00:00.000Z'),
  })

  expect(getGreeting()).toEqual({
    message: 'Hello from NestJS',
    time: '2026-01-01T00:00:00.000Z',
  })
})

test('createGetAdminSummary 从统计仓储读取概览', async () => {
  const summary = { users: 1, forms: 2, submissions: 3 }
  const getAdminSummary = createGetAdminSummary({
    getSummary: () => Promise.resolve(summary),
  })

  await expect(getAdminSummary()).resolves.toBe(summary)
})

test('迁移按 schema_migrations 建表并种入统计行', async () => {
  const db = createNodeSqliteDatabase(':memory:')

  await runMigrations(db, sqliteMigrations)
  await runMigrations(db, sqliteMigrations)

  const applied = await db.all<{ version: number }>('SELECT version FROM schema_migrations')
  expect(applied).toEqual([{ version: 1 }])
  await expect(createSqliteStatsRepository(db).getSummary()).resolves.toEqual({
    users: 128,
    forms: 36,
    submissions: 12048,
  })
})

test('transaction 提交后生效，异常时回滚', async () => {
  const db = createNodeSqliteDatabase(':memory:')
  await runMigrations(db, sqliteMigrations)
  const stats = createSqliteStatsRepository(db)

  await db.transaction(async tx => {
    await tx.run('UPDATE app_stats SET users = 0 WHERE id = 1')
  })
  await expect(stats.getSummary()).resolves.toMatchObject({ users: 0 })

  await expect(
    db.transaction(async tx => {
      await tx.run('UPDATE app_stats SET users = 999 WHERE id = 1')
      throw new Error('回滚')
    })
  ).rejects.toThrow('回滚')
  await expect(stats.getSummary()).resolves.toMatchObject({ users: 0 })
})
