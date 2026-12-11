import { expect, test } from 'vite-plus/test'

import { migrate } from '../../db/migrations'
import { createStatsRepository } from '../../db/stats-repository'
import { createNodeSqlDatabase } from '../../node/node-sql-database'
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

test('迁移按 user_version 建表并种入统计行', async () => {
  const db = createNodeSqlDatabase(':memory:')

  await migrate(db)
  await migrate(db)

  const version = await db.get<{ user_version: number }>('PRAGMA user_version')
  expect(version?.user_version).toBe(1)
  await expect(createStatsRepository(db).getSummary()).resolves.toEqual({
    users: 128,
    forms: 36,
    submissions: 12048,
  })
})

test('transaction 提交后生效，异常时回滚', async () => {
  const db = createNodeSqlDatabase(':memory:')
  await migrate(db)
  const stats = createStatsRepository(db)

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
