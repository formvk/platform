import type { PGlite } from '@electric-sql/pglite'

export interface Migration {
  version: number
  statements: readonly string[]
}

const MIGRATIONS_TABLE = `CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at VARCHAR(32) NOT NULL
)`

/** 与运行时无关的迁移执行器：用 schema_migrations 表记录已应用的版本。 */
export async function runMigrations(client: PGlite, migrations: readonly Migration[]): Promise<void> {
  await client.exec(MIGRATIONS_TABLE)

  const { rows } = await client.query<{ version: number }>('SELECT version FROM schema_migrations')
  const applied = new Set(rows.map(row => row.version))

  for (const migration of migrations) {
    if (applied.has(migration.version)) {
      continue
    }

    await client.transaction(async tx => {
      for (const statement of migration.statements) {
        await tx.exec(statement)
      }
      await tx.query('INSERT INTO schema_migrations (version, applied_at) VALUES ($1, $2)', [
        migration.version,
        new Date().toISOString(),
      ])
    })
  }
}
