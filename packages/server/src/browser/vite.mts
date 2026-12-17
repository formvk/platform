import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

import DrizzleORMMigrations from '@proj-airi/unplugin-drizzle-orm-migrations/vite'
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

/** packages/server 下 drizzle-kit 的配置目录，插件据此找到迁移 SQL */
const SERVER_ROOT = fileURLToPath(new URL('../..', import.meta.url))

/**
 * 把 drizzle-kit 生成的迁移 SQL 内联成虚拟模块 `virtual:drizzle-migrations.sql`，
 * 供浏览器运行时在 PGlite（IndexedDB）上执行同一套迁移。
 */
export function drizzleMigrationsPlugin(): Plugin {
  return DrizzleORMMigrations({ root: SERVER_ROOT })
}
