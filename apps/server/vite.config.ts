/**
 * Node 服务端构建：用 Vite 的 SSR 构建（ESM 产物），
 * `@platform/*` 是 workspace 源码，需要 noExternal 内联；PGlite 等运行时依赖保持 external。
 */
import { decoratorPlugin } from '@platform/server/browser/vite'

import { packageAliases } from '../../vite.aliases'

export default {
  plugins: [decoratorPlugin()],
  resolve: {
    alias: packageAliases,
  },
  ssr: {
    noExternal: [/^@platform\//],
  },
  build: {
    ssr: 'src/main.ts',
    outDir: 'dist',
    target: 'node22',
    sourcemap: true,
    minify: false,
    rollupOptions: {
      // PGlite 用 import.meta.url 定位 pglite.wasm / pglite.data，打进产物会找不到文件
      external: [/^@electric-sql\/pglite/],
      output: { format: 'es' },
    },
  },
}
