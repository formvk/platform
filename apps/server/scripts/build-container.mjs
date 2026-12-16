import { stat } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { build } from 'vite'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * 把容器端 Nest（dist/container/main.js）连同所有运行期依赖打成一个 CJS 单文件，
 * 浏览器里由 WebContainer 直接挂载执行，不需要在容器内安装依赖。
 */
await build({
  configFile: false,
  root,
  logLevel: 'warn',
  publicDir: false,
  build: {
    ssr: resolve(root, 'dist/container/main.js'),
    outDir: resolve(root, 'dist-container'),
    emptyOutDir: true,
    copyPublicDir: false,
    target: 'node20',
    minify: false,
    reportCompressedSize: false,
    rolldownOptions: {
      // 容器运行在 Node 上，Node 内置模块保持外部依赖，常见 API 由 WebContainer 提供
      external: [/^node:/],
      output: {
        format: 'cjs',
        entryFileNames: 'server.cjs',
        codeSplitting: false,
      },
    },
  },
  ssr: { noExternal: true },
})

const { size } = await stat(resolve(root, 'dist-container/server.cjs'))
console.log(`容器产物 dist-container/server.cjs（${(size / 1024 / 1024).toFixed(2)} MB）`)
