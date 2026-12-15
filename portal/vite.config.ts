import { federation } from '@module-federation/vite'
import { localServerPlugin } from '@platform/server/browser/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite-plus'

// 远端固定使用 dev 端口：preview 与 dev 不复用同一时间，方便本地联调
const remotes = {
  pc: { type: 'module' as const, name: 'pc', entry: 'http://localhost:5200/platform/pc/remoteEntry.js' },
  m: { type: 'module' as const, name: 'm', entry: 'http://localhost:5210/platform/m/remoteEntry.js' },
  admin: { type: 'module' as const, name: 'admin', entry: 'http://localhost:5220/platform/admin/remoteEntry.js' },
  adminM: {
    type: 'module' as const,
    name: 'adminM',
    entry: 'http://localhost:5230/platform/admin/m/remoteEntry.js',
  },
}

export default defineConfig({
  base: '/platform/',
  plugins: [
    react(),
    localServerPlugin(),
    {
      // Vite 的 base 中间件只认 /platform/，这里把 /platform 重定向到带斜杠的入口
      name: 'platform:redirect-base',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url === '/platform') {
            res.writeHead(302, { location: '/platform/' })
            res.end()
            return
          }

          next()
        })
      },
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url === '/platform') {
            res.writeHead(302, { location: '/platform/' })
            res.end()
            return
          }

          next()
        })
      },
    },
    federation({
      name: 'portal',
      dts: false,
      remotes,
      shared: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
    }),
  ],
  server: {
    port: 5100,
    proxy: {
      '/platform/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/platform/, ''),
      },
    },
  },
  preview: {
    port: 5100,
    proxy: {
      '/platform/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/platform/, ''),
      },
    },
  },
})
