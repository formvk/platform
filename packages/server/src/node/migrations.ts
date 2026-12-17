import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { migrate } from 'drizzle-orm/pglite/migrator'

import { getDb } from '../db'

/**
 * 迁移目录按运行环境解析：
 * - dev / 单测：源码直连，`src/node/migrations.ts` 旁边就是 `src/db/migrations`
 * - 生产：Vite 把源码打进 `apps/server/dist/main.js`，迁移由构建脚本复制到 `dist/db/migrations`
 */
function resolveMigrationsFolder(): string {
  const candidates = [new URL('../db/migrations', import.meta.url), new URL('./db/migrations', import.meta.url)].map(
    url => fileURLToPath(url)
  )

  const folder = candidates.find(candidate => existsSync(candidate))

  if (!folder) {
    throw new Error(`未找到迁移目录，已尝试：${candidates.join('、')}`)
  }

  return folder
}

/** Node 运行时执行 drizzle-kit 生成的迁移，与浏览器共用同一组 SQL */
export async function migrateNodeDatabase(): Promise<void> {
  await migrate(getDb(), { migrationsFolder: resolveMigrationsFolder() })
}
