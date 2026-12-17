/** 默认数据源标识：不传 dataSourceId 或请求未指定时都落到这里 */
export const DEFAULT_DATA_SOURCE_ID = 'default'

/** Node 侧默认数据目录，相对启动进程的 cwd */
const NODE_DATA_DIR = './pgdata'
/** 浏览器侧数据目录：PGlite 用 IndexedDB 文件系统，不需要跨域隔离响应头 */
const BROWSER_DATA_DIR = 'idb://pglite-database'

/** 浏览器打包产物里没有 window，用 globalThis 判断可同时通过两端类型检查 */
function isBrowserRuntime(): boolean {
  return typeof (globalThis as { window?: unknown }).window !== 'undefined'
}

/** 不直接引用 process，避免浏览器侧类型检查依赖 @types/node */
function readNodeDataDir(): string | undefined {
  return (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.PGLITE_DATA_DIR
}

/**
 * 两端 PGlite 的 dataDir 差异只在这里体现，db 层其余逻辑完全一致。
 * 多数据源按 dataSourceId 派生独立目录：默认数据源保持原路径，其余数据源追加 -<dataSourceId>，
 * 这样历史单库数据无需迁移，新租户/数据源各自拥有独立 PGlite。
 */
export function resolveDataDir(dataSourceId = DEFAULT_DATA_SOURCE_ID): string {
  if (isBrowserRuntime()) {
    return dataSourceId === DEFAULT_DATA_SOURCE_ID ? BROWSER_DATA_DIR : `${BROWSER_DATA_DIR}-${dataSourceId}`
  }

  const base = readNodeDataDir() ?? NODE_DATA_DIR
  return dataSourceId === DEFAULT_DATA_SOURCE_ID ? base : `${base}-${dataSourceId}`
}
