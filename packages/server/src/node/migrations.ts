import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { migrate } from 'drizzle-orm/pglite/migrator'

import type { DataSourceKind } from '../db'
import { getGlobalDb, setDataSourceInitializer } from '../db'

/**
 * 迁移目录按运行环境解析：
 * - dev / 单测：源码直连，`src/node/migrations.ts` 旁边就是 `src/db/migrations`
 * - 生产：Vite 把源码打进 `apps/server/dist/main.js`，迁移由构建脚本复制到 `dist/db/migrations`
 */
function resolveMigrationsRoot(): string {
  const candidates = [new URL('../db/migrations', import.meta.url), new URL('./db/migrations', import.meta.url)].map(
    url => fileURLToPath(url)
  )

  const root = candidates.find(candidate => existsSync(candidate))

  if (!root) {
    throw new Error(`未找到迁移目录，已尝试：${candidates.join('、')}`)
  }

  return root
}

export function getMigrationsFolder(root: string, kind: DataSourceKind): string {
  return join(root, kind)
}

/**
 * Node 运行时执行 drizzle-kit 生成的迁移，与浏览器共用同一组 SQL。
 * 全局库启动时迁移；工作空间库在首次打开时由初始化器自动跑对应迁移。
 */
export async function migrateNodeDatabase(): Promise<void> {
  const root = resolveMigrationsRoot()

  setDataSourceInitializer((db, kind) => migrate(db, { migrationsFolder: getMigrationsFolder(root, kind) }))
  await getGlobalDb()
}
