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

/** 两端 PGlite 的 dataDir 差异只在这里体现，db 层其余逻辑完全一致 */
export function resolveDataDir(): string {
  if (isBrowserRuntime()) {
    return BROWSER_DATA_DIR
  }

  return readNodeDataDir() ?? NODE_DATA_DIR
}
