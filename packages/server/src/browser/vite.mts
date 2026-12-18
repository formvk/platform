import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { Plugin } from 'vite'

/** `@rollup/plugin-swc` 的类型入口指向自身 TS 源码，这里只声明用到的签名，避免把 rollup 类型带进 tsc */
type SwcPluginFactory = (options: { swc: Record<string, unknown> }) => Plugin

type SwcTransform = (this: unknown, code: string, id: string) => Promise<{ code: string; map?: string } | null>

/** 只有出现行首装饰器的文件才需要降级 */
const DECORATOR_RE = /^\s*@[\w$.]+/m

const SOURCE_RE = /\.[cm]?[jt]sx?$/

/**
 * rolldown/oxc 不会降级 accessor 与标准（TC39）装饰器，含装饰器的文件先用 swc 转换。
 * 这里不用 withFilter：它的过滤在 dev / vitest 的 transform 管线里不生效，含装饰器的源码会被原样保留。
 */
export function decoratorPlugin(): Plugin {
  const swc = createRequire(import.meta.url)('@rollup/plugin-swc') as SwcPluginFactory
  const plugin = swc({
    swc: {
      jsc: {
        parser: { syntax: 'typescript', decorators: true },
        transform: { decoratorVersion: '2023-11' },
        externalHelpers: true,
      },
    },
  })
  const transform = plugin.transform as SwcTransform

  return {
    ...plugin,
    name: 'platform:decorator',
    enforce: 'pre',
    transform(code, id) {
      const cleanId = id.replace(/[?#].*$/, '')

      if (!SOURCE_RE.test(cleanId) || !DECORATOR_RE.test(code)) {
        return null
      }

      return transform.call(this, code, id)
    },
  }
}

/** packages/server 根目录，迁移目录在其 src/db/migrations/<kind> */
const SERVER_ROOT = fileURLToPath(new URL('../..', import.meta.url))

const VIRTUAL_MODULES = {
  'virtual:drizzle-global-migrations.sql': 'global',
  'virtual:drizzle-workspace-migrations.sql': 'workspace',
} as const

interface DrizzleMigrationEntry {
  idx: number
  when: number
  tag: string
  hash: string
  sql: string[]
}

/** 按 --> statement-breakpoint 拆成可逐条执行的 SQL，与 Node 侧 migrator 行为一致 */
function splitSqlStatements(sql: string): string[] {
  return sql
    .split('--> statement-breakpoint')
    .map(statement => statement.trim())
    .filter(Boolean)
}

async function loadMigrations(kind: 'global' | 'workspace'): Promise<DrizzleMigrationEntry[]> {
  const folder = join(SERVER_ROOT, 'src', 'db', 'migrations', kind)
  const journal = JSON.parse(await readFile(join(folder, 'meta', '_journal.json'), 'utf-8')) as {
    entries: { idx: number; when: number; tag: string }[]
  }

  return Promise.all(
    journal.entries.map(async entry => {
      const content = await readFile(join(folder, `${entry.tag}.sql`), 'utf-8')

      return {
        idx: entry.idx,
        when: entry.when,
        tag: entry.tag,
        hash: createHash('sha256').update(content).digest('hex'),
        sql: splitSqlStatements(content),
      }
    })
  )
}

/**
 * 把全局库与工作空间库的 drizzle-kit 迁移 SQL 分别内联成虚拟模块，
 * 供浏览器运行时在 PGlite（IndexedDB）上按数据源类型执行对应迁移。
 */
export function drizzleMigrationsPlugin(): Plugin {
  return {
    name: 'platform:drizzle-migrations',
    resolveId(source) {
      if (source in VIRTUAL_MODULES) {
        return `\0${source}`
      }

      return null
    },
    async load(id) {
      const source = id.startsWith('\0') ? id.slice(1) : id
      const kind = VIRTUAL_MODULES[source as keyof typeof VIRTUAL_MODULES]

      if (!kind) {
        return null
      }

      const migrations = await loadMigrations(kind)
      return `export default ${JSON.stringify(migrations)}`
    },
  }
}
