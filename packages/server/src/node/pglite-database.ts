import { PGlite } from '@electric-sql/pglite'

/**
 * Node 侧驱动：PGlite 把数据落到目录里，和浏览器侧共用同一套 Postgres 方言与仓储。
 * 传 `undefined` 时使用内存库，方便测试。
 */
export function createNodePglite(dataDir?: string): PGlite {
  return new PGlite(dataDir)
}
