import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { migrate } from 'drizzle-orm/pglite/migrator'

import { getDb } from '../db'

/** 构建时迁移文件会复制到 dist/db/migrations，watch 未复制时回退读源码目录 */
function resolveMigrationsFolder(): string {
  const built = join(__dirname, '..', 'db', 'migrations')
  return existsSync(built) ? built : join(__dirname, '..', '..', 'src', 'db', 'migrations')
}

/** Node 运行时执行 drizzle-kit 生成的迁移，与浏览器共用同一组 SQL */
export async function migrateNodeDatabase(): Promise<void> {
  await migrate(getDb(), { migrationsFolder: resolveMigrationsFolder() })
}
