import { lazy, Suspense, type ComponentType, type CSSProperties, type LazyExoticComponent } from 'react'

import { resolveRemote, type RemoteApp } from './resolve-remote'

const placeholderStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: '100vh',
  color: 'rgba(0, 0, 0, 0.45)',
}

const remoteApps: Record<RemoteApp, LazyExoticComponent<ComponentType>> = {
  pc: lazy(async () => ({ default: (await import('pc/App')).App })),
  m: lazy(async () => ({ default: (await import('m/App')).App })),
  admin: lazy(async () => ({ default: (await import('admin/App')).App })),
  adminM: lazy(async () => ({ default: (await import('adminM/App')).App })),
}

const MOBILE_UA = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS|Windows Phone|MicroMessenger/i

// 聚合路径（如 /platform/settings）不改 URL，由远端按聚合前缀计算路由 basename
const RemoteApp = remoteApps[resolveRemote(window.location.pathname, MOBILE_UA.test(navigator.userAgent))]

/** 入口只负责按路径加载对应的远端应用，不含业务代码 */
export function App() {
  return (
    <Suspense fallback={<div style={placeholderStyle}>正在加载应用...</div>}>
      <RemoteApp />
    </Suspense>
  )
}
