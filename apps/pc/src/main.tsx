import { registerLocalServer } from '@platform/server/browser/register'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { App } from './App'

import './style.less'

async function bootstrap() {
  // 只有显式开启时才把 /api 交给浏览器内的本地数据库
  if (import.meta.env.VITE_LOCAL_SERVER === '1') {
    await registerLocalServer()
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
