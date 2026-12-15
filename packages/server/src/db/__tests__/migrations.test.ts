import { expect, test } from 'vite-plus/test'

import { createNodeSqliteDatabase } from '../../node/sqlite-database'
import { runMigrations } from '../migrations'
import { sqliteMigrations } from '../sqlite/migrations'

test('迁移按 schema_migrations 记录版本且可重复执行', async () => {
  const db = createNodeSqliteDatabase(':memory:')

  await runMigrations(db, sqliteMigrations)
  await runMigrations(db, sqliteMigrations)

  await expect(db.all('SELECT version FROM schema_migrations')).resolves.toEqual([{ version: 1 }, { version: 2 }])
})

test('transaction 提交后生效，异常时回滚', async () => {
  const db = createNodeSqliteDatabase(':memory:')
  await runMigrations(db, sqliteMigrations)

  await db.transaction(async tx => {
    await tx.run('UPDATE app_stats SET users = 0 WHERE id = 1')
  })
  await expect(db.get('SELECT users FROM app_stats WHERE id = 1')).resolves.toEqual({ users: 0 })

  await expect(
    db.transaction(async tx => {
      await tx.run('UPDATE app_stats SET users = 999 WHERE id = 1')
      throw new Error('回滚')
    })
  ).rejects.toThrow('回滚')
  await expect(db.get('SELECT users FROM app_stats WHERE id = 1')).resolves.toEqual({ users: 0 })
})
