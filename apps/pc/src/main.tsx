import { startLocalServer } from '@platform/server/browser/start-local-server'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from './App'

import './style.less'

async function bootstrap() {
  // 只有显式开启时才在浏览器里用 WebContainer 启动 Nest
  if (import.meta.env.VITE_LOCAL_SERVER === '1') {
    await startLocalServer()
  }

  const container = document.getElementById('root')

  if (!container) {
    throw new Error('未找到 #root 挂载节点')
  }

  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
}

void bootstrap()
