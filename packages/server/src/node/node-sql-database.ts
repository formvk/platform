import { DatabaseSync } from 'node:sqlite'

import type { SqlDatabase, SqlParameter } from '../ports/sql-database'

/** Node 侧驱动：node:sqlite 是同步 API，这里按端口包成异步。 */
export function createNodeSqlDatabase(filename: string): SqlDatabase {
  const database = new DatabaseSync(filename)
  database.exec('PRAGMA journal_mode = WAL')

  const api: SqlDatabase = {
    async all<T>(sql: string, params?: readonly SqlParameter[]): Promise<T[]> {
      const statement = database.prepare(sql)
      return statement.all(...(params ?? [])) as unknown as T[]
    },

    async get<T>(sql: string, params?: readonly SqlParameter[]): Promise<T | undefined> {
      const statement = database.prepare(sql)
      return statement.get(...(params ?? [])) as unknown as T | undefined
    },

    async run(sql: string, params?: readonly SqlParameter[]): Promise<void> {
      const statement = database.prepare(sql)
      statement.run(...(params ?? []))
    },

    async exec(sql: string): Promise<void> {
      database.exec(sql)
    },

    async transaction<T>(work: (db: SqlDatabase) => Promise<T>): Promise<T> {
      database.exec('BEGIN')
      try {
        const result = await work(api)
        database.exec('COMMIT')
        return result
      } catch (error) {
        database.exec('ROLLBACK')
        throw error
      }
    },
  }

  return api
}
