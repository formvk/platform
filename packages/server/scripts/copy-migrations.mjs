import { cp } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

/** Node 运行时用 drizzle-orm/pglite/migrator 读目录，迁移 SQL 需要跟着 dist 一起走 */
const source = fileURLToPath(new URL('../src/db/migrations', import.meta.url))
const target = fileURLToPath(new URL('../dist/db/migrations', import.meta.url))

await cp(source, target, { recursive: true })
