import type { SqlDatabase } from '../ports/sql-database'

interface Migration {
  version: number
  statements: readonly string[]
}

export const migrations: readonly Migration[] = [
  {
    version: 1,
    statements: [
      `CREATE TABLE app_stats (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        users INTEGER NOT NULL,
        forms INTEGER NOT NULL,
        submissions INTEGER NOT NULL
      )`,
      `INSERT INTO app_stats (id, users, forms, submissions) VALUES (1, 128, 36, 12048)`,
    ],
  },
]

/** 以 PRAGMA user_version 记录版本，逐个执行未应用的迁移。 */
export async function migrate(db: SqlDatabase): Promise<void> {
  const row = await db.get<{ user_version: number }>('PRAGMA user_version')
  const currentVersion = row?.user_version ?? 0

  for (const migration of migrations) {
    if (migration.version <= currentVersion) {
      continue
    }

    await db.transaction(async tx => {
      for (const statement of migration.statements) {
        await tx.exec(statement)
      }
      // PRAGMA 不支持绑定参数，版本号来自本地常量
      await tx.exec(`PRAGMA user_version = ${migration.version}`)
    })
  }
}
