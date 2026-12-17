import { cpSync, existsSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** 迁移 SQL 只有一套，随产物复制到 dist/db/migrations，Node 侧 migrator 按目录读取 */
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const source = join(root, '..', '..', 'packages', 'server', 'src', 'db', 'migrations')
const target = join(root, 'dist', 'db', 'migrations')

if (!existsSync(source)) {
  throw new Error(`未找到迁移目录：${source}`)
}

rmSync(target, { recursive: true, force: true })
cpSync(source, target, { recursive: true })
console.log(`[server] 迁移已复制到 ${target}`)
