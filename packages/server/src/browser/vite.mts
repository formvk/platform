import { createRequire } from 'node:module'
import { join } from 'node:path'

import type { Plugin } from 'vite'

/**
 * 为应用接入浏览器内本地服务：
 * - dev 下以 sw.js 结尾的路径提供 Service Worker 入口（兼容 /platform/ 等 base 前缀）
 * - build 下额外输出 sw.js，并让 worker 以 ES module 打包（sqlite-wasm 依赖 import.meta）
 */
export function localServerPlugin(): Plugin {
  return {
    name: 'platform:browser-local-server',

    config(config, env) {
      const base = {
        worker: { format: 'es' as const },
        // sqlite-wasm 自带 wasm 定位逻辑，交给 Vite 按源码处理
        optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] },
      }

      if (env.command !== 'build') {
        return base
      }

      const root = config.root ?? process.cwd()

      return {
        ...base,
        build: {
          rollupOptions: {
            input: { main: 'index.html', sw: resolveSwEntry(root) },
            output: {
              entryFileNames: chunk => (chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js'),
            },
          },
        },
      }
    },

    configureServer(server) {
      const swUrl = `/@fs/${resolveSwEntry(server.config.root)}`

      server.middlewares.use((request, response, next) => {
        // 兼容带 base 的路径（如 /platform/sw.js、/platform/pc/sw.js）
        const pathname = request.url?.split('?')[0] ?? ''

        if (!pathname.endsWith('/sw.js')) {
          next()
          return
        }

        void server
          .transformRequest(swUrl)
          .then(result => {
            response.setHeader('Content-Type', 'text/javascript')
            response.setHeader('Service-Worker-Allowed', '/')
            // 每次请求都带新版本号，保证 dev 下 Service Worker 脚本更新后能重新安装
            response.end(`// dev ${Date.now()}\n${result?.code ?? ''}`)
          })
          .catch(next)
      })
    },
  }
}

function resolveSwEntry(root: string): string {
  return createRequire(join(root, 'package.json')).resolve('@platform/server/browser/sw')
}
