/** 全局库数据源标识：用户、会话与工作空间元信息统一存放在这里 */
export const GLOBAL_DATA_SOURCE_ID = 'global'

/** Node 侧默认数据目录，相对启动进程的 cwd */
const NODE_DATA_DIR = './pgdata'
/** 浏览器侧数据目录：PGlite 用 IndexedDB 文件系统，不需要跨域隔离响应头 */
const BROWSER_DATA_DIR = 'idb://pglite-database'

/** 浏览器打包产物里没有 window，用 globalThis 判断可同时通过两端类型检查 */
function isBrowserRuntime(): boolean {
  return typeof (globalThis as { window?: unknown }).window !== 'undefined'
}

/** 不直接引用 process，避免浏览器侧类型检查依赖 @types/node */
function readNodeEnv(name: string): string | undefined {
  return (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name]
}

/** 读取环境变量：浏览器侧没有 process，统一返回 undefined */
export function readEnv(name: string): string | undefined {
  return readNodeEnv(name)
}

/** 指定邮箱注册时自动提升为超级管理员 */
export function isSuperAdminEmail(email: string): boolean {
  const configured = readNodeEnv('SUPER_ADMIN_EMAIL')?.trim().toLowerCase()
  return Boolean(configured && configured === email.trim().toLowerCase())
}

/**
 * 两端 PGlite 的 dataDir 差异只在这里体现，db 层其余逻辑完全一致。
 * 全局库使用独立的 global 目录；每个工作空间按 workspaceId 派生独立目录。
 * 测试使用 memory:// 时每个数据源都开独立的 PGlite 内存库。
 */
export function resolveDataDir(dataSourceId = GLOBAL_DATA_SOURCE_ID): string {
  if (isBrowserRuntime()) {
    return dataSourceId === GLOBAL_DATA_SOURCE_ID ? BROWSER_DATA_DIR : `${BROWSER_DATA_DIR}-${dataSourceId}`
  }

  const base = readNodeDataDir() ?? NODE_DATA_DIR

  if (base.startsWith('memory://')) {
    return base
  }

  return dataSourceId === GLOBAL_DATA_SOURCE_ID ? `${base}-global` : `${base}-${dataSourceId}`
}

function readNodeDataDir(): string | undefined {
  return readNodeEnv('PGLITE_DATA_DIR')
}
