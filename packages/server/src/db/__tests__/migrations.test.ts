import { PGlite } from '@electric-sql/pglite'
import { expect, test } from 'vite-plus/test'

import { runMigrations } from '../migrations'
import { pgliteMigrations } from '../pglite/migrations'

test('迁移按 schema_migrations 记录版本且可重复执行', async () => {
  const client = new PGlite()

  await runMigrations(client, pgliteMigrations)
  await runMigrations(client, pgliteMigrations)

  const { rows } = await client.query('SELECT version FROM schema_migrations ORDER BY version')

  expect(rows).toEqual([{ version: 1 }, { version: 2 }])
})

test('transaction 提交后生效，异常时回滚', async () => {
  const client = new PGlite()
  await runMigrations(client, pgliteMigrations)

  await client.transaction(async tx => {
    await tx.query('UPDATE app_stats SET users = 0 WHERE id = 1')
  })
  await expect(client.query('SELECT users FROM app_stats WHERE id = 1')).resolves.toMatchObject({
    rows: [{ users: 0 }],
  })

  await expect(
    client.transaction(async tx => {
      await tx.query('UPDATE app_stats SET users = 999 WHERE id = 1')
      throw new Error('回滚')
    })
  ).rejects.toThrow('回滚')

  const { rows } = await client.query('SELECT users FROM app_stats WHERE id = 1')
  expect(rows).toEqual([{ users: 0 }])
})
