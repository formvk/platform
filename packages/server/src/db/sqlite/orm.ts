import { drizzle } from 'drizzle-orm/sqlite-proxy'

import type { SqlDatabase, SqlParameter } from '../../ports/sql-database'

/**
 * 把 SqlDatabase 端口适配成 drizzle 的 sqlite-proxy 驱动，
 * 让浏览器内的 sqlite-wasm 与测试用的 Node SQLite 共用同一套 ORM 查询代码。
 */
export function createSqliteOrm(db: SqlDatabase) {
  return drizzle(async (sql, params, method) => {
    const bound = params as readonly SqlParameter[]

    if (method === 'run') {
      await db.run(sql, bound)
      return { rows: [] }
    }

    const rows = await db.all<Record<string, unknown>>(sql, bound)
    // sqlite-proxy 约定按列顺序返回数组
    return { rows: rows.map(row => Object.values(row)) }
  })
}
