import { federation } from '@module-federation/vite'
import { decoratorPlugin, localServerPlugin } from '@platform/server/browser/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, lazyPlugins } from 'vite-plus'

const apiProxy = {
  '/platform/api': {
    target: 'http://localhost:3000',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/platform/, ''),
  },
}

// 浏览器内 Nest（WebContainer）依赖跨域隔离后的 SharedArrayBuffer；
// credentialless 让跨端口的远端资源仍能加载，CORP 头保证聚合入口能引用本端资源
const crossOriginHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
  'Cross-Origin-Resource-Policy': 'cross-origin',
}

export default defineConfig({
  // 由入口项目按 /platform/admin/pc 动态加载，同时也是独立静态页的 base
  base: '/platform/admin/pc/',
  plugins: lazyPlugins(() => [
    react(),
    decoratorPlugin(),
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
    headers: crossOriginHeaders,
    proxy: apiProxy,
  },
  preview: {
    port: 5220,
    headers: crossOriginHeaders,
    proxy: apiProxy,
  },
})
