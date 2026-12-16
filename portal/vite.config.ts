import { federation } from '@module-federation/vite'
import { decoratorPlugin, localServerPlugin } from '@platform/server/browser/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite-plus'

// 远端固定使用 dev 端口：preview 与 dev 不复用同一时间，方便本地联调
// PAGES=1 时（GitHub Pages 构建）所有产物同源部署，remoteEntry 用相对本站的绝对路径
const pages = process.env.PAGES === '1'

function remote(name: string, path: string, port: number) {
  return {
    type: 'module' as const,
    name,
    entry: pages ? `${path}remoteEntry.js` : `http://localhost:${port}${path}remoteEntry.js`,
  }
}

const apiProxy = {
  '/platform/api': {
    target: 'http://localhost:3000',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/platform/, ''),
  },
}

// 浏览器内 Nest（WebContainer）依赖跨域隔离后的 SharedArrayBuffer；
// credentialless 让跨端口的远端资源仍能加载，CORP 头保证远端之间可以互相引用
const crossOriginHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
  'Cross-Origin-Resource-Policy': 'cross-origin',
}

const remotes = {
  pc: remote('pc', '/platform/pc/', 5200),
  m: remote('m', '/platform/m/', 5210),
  admin: remote('admin', '/platform/admin/pc/', 5220),
  adminM: remote('adminM', '/platform/admin/m/', 5230),
}

export default defineConfig({
  base: '/platform/',
  plugins: [
    react(),
    decoratorPlugin(),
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
      // 默认策略会把四个远端入口全部预取；改为按需加载，只加载命中的那个远端
      shareStrategy: 'loaded-first',
      shared: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
    }),
  ],
  server: {
    port: 5100,
    headers: crossOriginHeaders,
    proxy: apiProxy,
  },
  preview: {
    port: 5100,
    headers: crossOriginHeaders,
    proxy: apiProxy,
  },
})
