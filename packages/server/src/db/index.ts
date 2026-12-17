import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import type { PgliteDatabase } from 'drizzle-orm/pglite'

import { resolveDataDir } from '../lib/env'
import * as schema from './schema'

/**
 * 两端共用的 Drizzle 实例类型。
 * Node 与浏览器只有 PGlite 的 dataDir 不同，schema 与查询代码完全一致。
 */
export type Db = PgliteDatabase<typeof schema> & { $client: PGlite }

/** 创建 PGlite 并包成 Drizzle；不传 dataDir 时使用内存库，供测试使用 */
export function createDb(dataDir?: string): Db {
  return drizzle(new PGlite(dataDir), { schema })
}

let cached: Db | null = null

/** 全局唯一数据库入口：禁止在其他文件里直接 new PGlite */
export function getDb(): Db {
  cached ??= createDb(resolveDataDir())
  return cached
}

/** 替换或清空单例，仅供测试隔离使用 */
export function setDb(db: Db | null): void {
  cached = db
}

/** 关闭并清空单例：dev 热重载时先释放数据目录，避免新旧实例同时占用同一个 PGlite */
export async function closeDb(): Promise<void> {
  const db = cached
  cached = null

  if (db) {
    await db.$client.close()
  }
}
