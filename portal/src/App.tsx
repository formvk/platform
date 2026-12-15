import { lazy, Suspense, type ComponentType, type CSSProperties, type LazyExoticComponent } from 'react'

const placeholderStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: '100vh',
  color: 'rgba(0, 0, 0, 0.45)',
}

const pcApp = lazy(async () => ({ default: (await import('pc/App')).App }))
const mobileApp = lazy(async () => ({ default: (await import('m/App')).App }))
const adminApp = lazy(async () => ({ default: (await import('admin/App')).App }))
const adminMobileApp = lazy(async () => ({ default: (await import('adminM/App')).App }))

// 前缀匹配，长前缀在前：/platform/admin/m 优先于 /platform/admin
const prefixedApps: readonly { prefix: string; component: LazyExoticComponent<ComponentType> }[] = [
  { prefix: '/platform/admin/m', component: adminMobileApp },
  { prefix: '/platform/admin', component: adminApp },
  { prefix: '/platform/pc', component: pcApp },
  { prefix: '/platform/m', component: mobileApp },
]

const MOBILE_UA = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS|Windows Phone|MicroMessenger/i

function resolveRemote(pathname: string): LazyExoticComponent<ComponentType> | undefined {
  const matched = prefixedApps.find(item => pathname.startsWith(item.prefix))

  if (matched) {
    return matched.component
  }

  // 只带 /platform 前缀时按设备自动选择 PC / 移动端
  if (pathname === '/platform' || pathname.startsWith('/platform/')) {
    return MOBILE_UA.test(navigator.userAgent) ? mobileApp : pcApp
  }

  return undefined
}

const pathname = window.location.pathname.replace(/\/+$/, '')
const RemoteApp = resolveRemote(pathname)

/** 入口只负责按路径加载对应的远端应用，不含业务代码 */
export function App() {
  if (!RemoteApp) {
    return <div style={placeholderStyle}>未找到应用：{pathname || '/'}</div>
  }

  return (
    <Suspense fallback={<div style={placeholderStyle}>正在加载应用...</div>}>
      <RemoteApp />
    </Suspense>
  )
}
