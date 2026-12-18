import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import type { PgliteDatabase } from 'drizzle-orm/pglite'

import { DEFAULT_DATA_SOURCE_ID, resolveDataDir } from '../lib/env'
import * as schema from './schema'

export { DEFAULT_DATA_SOURCE_ID }

/**
 * 两端共用的 Drizzle 实例类型。
 * Node 与浏览器只有 PGlite 的 dataDir 不同，schema 与查询代码完全一致。
 */
export type Db = PgliteDatabase<typeof schema> & { $client: PGlite }

/** 仓储可用的执行器：普通 Db 或 db.transaction 回调里的事务对象 */
export type DbExecutor = Pick<Db, 'select' | 'insert' | 'update' | 'delete'>

/** 新数据源首次打开时执行的初始化（Node / 浏览器各自注册自己的迁移实现） */
export type DataSourceInitializer = (db: Db) => Promise<void> | void

const DATA_SOURCE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/

/** 数据源标识同时用于拼接 Node 目录与 IndexedDB 名，必须限制字符集防路径穿越 */
export function isValidDataSourceId(dataSourceId: string): boolean {
  return DATA_SOURCE_ID_PATTERN.test(dataSourceId)
}

function assertValidDataSourceId(dataSourceId: string): void {
  if (!isValidDataSourceId(dataSourceId)) {
    throw new Error(`[db] 数据源标识不合法：${dataSourceId}`)
  }
}

/** 创建 PGlite 并包成 Drizzle；不传 dataDir 时使用内存库，供测试使用 */
export function createDb(dataDir?: string): Db {
  return drizzle(new PGlite(dataDir), { schema })
}

const dataSources = new Map<string, Db>()
const opening = new Map<string, Promise<Db>>()
/** 服务端允许按请求打开的数据源白名单：默认数据源始终允许，请求头不能凭空创建任意库 */
const registeredDataSources = new Set<string>()
let initializer: DataSourceInitializer | null = null
/** closeDb 时递增，用于阻止正在打开的数据源在关闭后写回缓存 */
let generation = 0

/** 注册数据源初始化器：运行时（Node / 浏览器）各自把迁移挂在这里，新数据源首次打开时自动执行一次 */
export function setDataSourceInitializer(next: DataSourceInitializer | null): void {
  initializer = next
}

/** 登记允许按请求懒打开的数据源（租户映射 / 部署配置）；默认数据源无需登记 */
export function registerDataSource(dataSourceId: string): void {
  assertValidDataSourceId(dataSourceId)
  registeredDataSources.add(dataSourceId)
}

/** 数据源是否已登记（默认数据源始终视为已登记） */
export function isDataSourceRegistered(dataSourceId: string): boolean {
  return dataSourceId === DEFAULT_DATA_SOURCE_ID || registeredDataSources.has(dataSourceId)
}

/** 登记一个已就绪的数据源（测试或外部托管连接），同时加入允许打开的白名单；传 null 只移除登记，不关闭连接 */
export function setDataSource(dataSourceId: string, db: Db | null): void {
  assertValidDataSourceId(dataSourceId)

  if (db === null) {
    dataSources.delete(dataSourceId)
    registeredDataSources.delete(dataSourceId)
    return
  }

  dataSources.set(dataSourceId, db)
  registeredDataSources.add(dataSourceId)
}

/**
 * 按请求解析数据源：已登记的连接直接复用，未登记的按运行时 dataDir 懒创建并跑一次初始化/迁移。
 * 只允许打开已登记的数据源；并发请求同一个新数据源时共享同一个打开中的 Promise，避免重复打开同一个 PGlite 目录。
 */
export function getDataSource(dataSourceId: string): Promise<Db> {
  assertValidDataSourceId(dataSourceId)

  if (!isDataSourceRegistered(dataSourceId)) {
    throw new Error(`[db] 数据源未注册：${dataSourceId}`)
  }

  const ready = dataSources.get(dataSourceId)
  if (ready) {
    return Promise.resolve(ready)
  }

  const pending = opening.get(dataSourceId)
  if (pending) {
    return pending
  }

  const promise = openDataSource(dataSourceId, generation).finally(() => {
    // closeDb 后可能已经重新打开了同 id 的新 Promise，只清理自己
    if (opening.get(dataSourceId) === promise) {
      opening.delete(dataSourceId)
    }
  })

  opening.set(dataSourceId, promise)
  return promise
}

async function openDataSource(dataSourceId: string, currentGeneration: number): Promise<Db> {
  const db = createDb(resolveDataDir(dataSourceId))

  try {
    if (initializer) {
      await initializer(db)
    }
  } catch (error) {
    await db.$client.close().catch(() => undefined)
    throw error
  }

  if (currentGeneration !== generation) {
    await db.$client.close().catch(() => undefined)
    throw new Error(`[db] 数据源已关闭：${dataSourceId}`)
  }

  dataSources.set(dataSourceId, db)
  return db
}

/** 替换或清空默认数据源，仅供测试隔离使用 */
export function setDb(db: Db | null): void {
  setDataSource(DEFAULT_DATA_SOURCE_ID, db)
}

/** 关闭并清空全部数据源：Node 关闭 / dev 热重载时释放所有 PGlite 数据目录 */
export async function closeDb(): Promise<void> {
  generation += 1
  const pendingOpens = [...opening.values()]
  opening.clear()
  // 先等待正在打开的数据源结束（它们会因 generation 变化关闭连接并抛错），再关闭已就绪连接
  await Promise.allSettled(pendingOpens)

  const dbs = [...dataSources.values()]
  dataSources.clear()
  registeredDataSources.clear()

  await Promise.all(dbs.map(db => db.$client.close().catch(() => undefined)))
}
