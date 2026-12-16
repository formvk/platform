import { PGlite } from '@electric-sql/pglite'
import { expect, test } from 'vite-plus/test'

import { runMigrations } from '../../migrations'
import { pgliteMigrations } from '../migrations'
import { createPgliteStatsRepository } from '../stats-repository'

test('统计仓储读取迁移种入的概览数据', async () => {
  const client = new PGlite()
  await runMigrations(client, pgliteMigrations)

  await expect(createPgliteStatsRepository(client).getSummary()).resolves.toEqual({
    users: 128,
    forms: 36,
    submissions: 12048,
  })
})
