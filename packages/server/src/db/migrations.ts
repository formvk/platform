import type { SqlDatabase } from '../ports/sql-database'

export interface Migration {
  version: number
  statements: readonly string[]
}

const MIGRATIONS_TABLE = `CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at VARCHAR(32) NOT NULL
)`

/** 与方言无关的迁移执行器：用 schema_migrations 表记录已应用的版本。 */
export async function runMigrations(db: SqlDatabase, migrations: readonly Migration[]): Promise<void> {
  await db.exec(MIGRATIONS_TABLE)

  const applied = new Set(
    (await db.all<{ version: number }>('SELECT version FROM schema_migrations')).map(row => row.version)
  )

  for (const migration of migrations) {
    if (applied.has(migration.version)) {
      continue
    }

    await db.transaction(async tx => {
      for (const statement of migration.statements) {
        await tx.exec(statement)
      }
      await tx.run('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)', [
        migration.version,
        new Date().toISOString(),
      ])
    })
  }
}
