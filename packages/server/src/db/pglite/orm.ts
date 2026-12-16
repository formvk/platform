import type { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'

/** 仓储统一通过 Drizzle 访问 PGlite，Node 与浏览器共用同一份 Postgres 方言。 */
export function createPgliteOrm(client: PGlite) {
  return drizzle(client)
}
