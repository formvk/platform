import { expect, test } from 'vite-plus/test'

import { createNodeSqliteDatabase } from '../../../node/sqlite-database'
import { runMigrations } from '../../migrations'
import { sqliteMigrations } from '../migrations'
import { createSqliteStatsRepository } from '../stats-repository'

test('统计仓储读取迁移种入的概览数据', async () => {
  const db = createNodeSqliteDatabase(':memory:')
  await runMigrations(db, sqliteMigrations)

  await expect(createSqliteStatsRepository(db).getSummary()).resolves.toEqual({
    users: 128,
    forms: 36,
    submissions: 12048,
  })
})
