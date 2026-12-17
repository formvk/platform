import { federation } from '@module-federation/vite'
import { decoratorPlugin, drizzleMigrationsPlugin } from '@platform/server/browser/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, lazyPlugins } from 'vite-plus'

import { packageAliases } from '../../vite.aliases'

const apiProxy = {
  '/platform/api': {
    target: 'http://localhost:3000',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/platform/, ''),
  },
}

export default defineConfig({
  // 由入口项目按 /platform/admin/pc 动态加载，同时也是独立静态页的 base
  base: '/platform/admin/pc/',
  resolve: {
    alias: packageAliases,
  },
  // PGlite 的 wasm 通过 new URL 定位，预打包会破坏相对路径
  optimizeDeps: {
    exclude: ['@electric-sql/pglite'],
  },
  plugins: lazyPlugins(() => [
    react(),
    decoratorPlugin(),
    drizzleMigrationsPlugin(),
    federation({
      name: 'admin',
      filename: 'remoteEntry.js',
      dts: false,
      exposes: {
        './App': './src/App.tsx',
      },
      shared: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
    }),
  ]),
  server: {
    port: 5220,
    proxy: apiProxy,
  },
  preview: {
    port: 5220,
    proxy: apiProxy,
  },
})
