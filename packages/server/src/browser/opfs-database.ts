import type { BindingSpec, Database, Sqlite3Static } from '@sqlite.org/sqlite-wasm'
import sqlite3InitModule from '@sqlite.org/sqlite-wasm'
import wasmUrl from '@sqlite.org/sqlite-wasm/sqlite3.wasm?url'

import type { SqlDatabase, SqlParameter } from '../ports/sql-database'

/** sqlite-wasm 运行时支持 locateFile，类型声明没有暴露该参数 */
type Sqlite3Init = (options?: { locateFile?: (path: string) => string }) => Promise<Sqlite3Static>

const DATABASE_FILE = '/platform.sqlite3'

/**
 * OPFS 只能由 Dedicated Worker 通过 SAH Pool 独占访问，因此这里只在选主成功的 worker 中调用。
 */
export async function createOpfsSqlDatabase(): Promise<SqlDatabase> {
  const initSqlite = sqlite3InitModule as Sqlite3Init
  const sqlite3 = await initSqlite({ locateFile: () => wasmUrl })

  try {
    const pool = await sqlite3.installOpfsSAHPoolVfs({ name: 'platform', directory: '/platform-sahpool' })
    return wrapDatabase(new pool.OpfsSAHPoolDb(DATABASE_FILE))
  } catch (error) {
    // 无痕模式等场景下 OPFS 不可用，退回内存库保证接口可用
    console.warn('[local-db] OPFS 不可用，改用内存数据库', error)
    return wrapDatabase(new sqlite3.oo1.DB(':memory:', 'ct'))
  }
}

function wrapDatabase(database: Database): SqlDatabase {
  const toBinding = (params?: readonly SqlParameter[]): BindingSpec | undefined => params

  const api: SqlDatabase = {
    async all<T>(sql: string, params?: readonly SqlParameter[]): Promise<T[]> {
      return database.selectObjects(sql, toBinding(params)) as unknown as T[]
    },

    async get<T>(sql: string, params?: readonly SqlParameter[]): Promise<T | undefined> {
      return database.selectObject(sql, toBinding(params)) as unknown as T | undefined
    },

    async run(sql: string, params?: readonly SqlParameter[]): Promise<void> {
      database.exec({ sql, bind: toBinding(params) })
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
