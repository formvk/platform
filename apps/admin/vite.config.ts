import { federation } from '@module-federation/vite'
import { localServerPlugin } from '@platform/server/browser/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, lazyPlugins } from 'vite-plus'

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
  plugins: lazyPlugins(() => [
    react(),
    localServerPlugin(),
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
