import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'

import { loadEnv, type Plugin } from 'vite'
import { withFilter } from 'vite-plus'

/** 容器产物相对仓库根的位置，由 pnpm build:container 产出 */
const CONTAINER_BUNDLE = 'apps/server/dist-container/server.cjs'

/**
 * 为应用接入浏览器内本地服务：
 * - dev 下以 local-server.cjs 结尾的路径直接返回容器产物（兼容 /platform/ 等 base 前缀）
 * - build 下把容器产物一并输出到产物目录，静态部署后仍能取到
 * - worker 以 ES module 打包，sqlite-wasm 依赖 import.meta
 */
export function localServerPlugin(): Plugin {
  let root = process.cwd()
  let mode = 'production'

  return {
    name: 'platform:browser-local-server',

    config() {
      return {
        worker: { format: 'es' as const },
        // sqlite-wasm 自带 wasm 定位逻辑，交给 Vite 按源码处理
        optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] },
      }
    },

    configResolved(config) {
      root = config.root
      mode = config.mode
    },

    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const pathname = request.url?.split('?')[0] ?? ''

        if (!pathname.endsWith('/local-server.cjs')) {
          next()
          return
        }

        const file = resolveContainerBundle(server.config.root)

        if (!existsSync(file)) {
          response.statusCode = 404
          response.end('// 未找到容器产物，请先执行 pnpm build:container')
          return
        }

        response.setHeader('Content-Type', 'text/javascript')
        response.end(readFileSync(file))
      })
    },

    generateBundle() {
      // 没开启浏览器内本地服务时不必输出容器产物，避免静态站点携带无法运行的 bundle
      if (loadEnv(mode, root, '').VITE_LOCAL_SERVER !== '1') {
        return
      }

      const file = resolveContainerBundle(root)

      if (!existsSync(file)) {
        this.warn('未找到容器产物，请先执行 pnpm build:container')
        return
      }

      this.emitFile({ type: 'asset', fileName: 'local-server.cjs', source: readFileSync(file) })
    },
  }
}

/** 从应用目录向上找到仓库根（以 pnpm-workspace.yaml 为界） */
function resolveContainerBundle(root: string): string {
  let current = resolve(root)

  while (dirname(current) !== current) {
    if (existsSync(join(current, 'pnpm-workspace.yaml'))) {
      return join(current, CONTAINER_BUNDLE)
    }

    current = dirname(current)
  }

  return join(resolve(root), CONTAINER_BUNDLE)
}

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
