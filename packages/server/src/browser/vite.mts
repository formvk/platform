import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

import DrizzleORMMigrations from '@proj-airi/unplugin-drizzle-orm-migrations/vite'
import type { Plugin } from 'vite'
import { withFilter } from 'vite-plus'

/** `@rollup/plugin-swc` 的类型入口指向自身 TS 源码，这里只声明用到的签名，避免把 rollup 类型带进 tsc */
type SwcPluginFactory = (options: { swc: Record<string, unknown> }) => unknown

/** rolldown/oxc 不会降级 accessor 与标准（TC39）装饰器，含装饰器的文件先用 swc 转换 */
export function decoratorPlugin(): Plugin {
  const swc = createRequire(import.meta.url)('@rollup/plugin-swc') as SwcPluginFactory

  return withFilter(
    swc({
      swc: {
        jsc: {
          parser: { syntax: 'typescript', decorators: true },
          transform: { decoratorVersion: '2023-11' },
          externalHelpers: true,
        },
      },
    }) as Plugin,
    { transform: { code: /^\s*@[\w$.]+/m, id: /\.[cm]?[jt]sx?$/ } }
  )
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
