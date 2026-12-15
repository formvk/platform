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

const MOBILE_UA = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS|Windows Phone|MicroMessenger/i

function isMobileDevice() {
  return MOBILE_UA.test(navigator.userAgent)
}

/**
 * 聚合入口只处理 /platform 与 /platform/admin：
 * 具体应用路径（/platform/pc 等）是各自的独立静态页，不经过这里。
 */
function resolveRemote(pathname: string): LazyExoticComponent<ComponentType> {
  if (pathname.startsWith('/platform/admin')) {
    if (pathname.startsWith('/platform/admin/m')) {
      return adminMobileApp
    }

    if (pathname.startsWith('/platform/admin/pc')) {
      return adminApp
    }

    return isMobileDevice() ? adminMobileApp : adminApp
  }

  if (pathname.startsWith('/platform/pc')) {
    return pcApp
  }

  if (pathname.startsWith('/platform/m')) {
    return mobileApp
  }

  return isMobileDevice() ? mobileApp : pcApp
}

const pathname = window.location.pathname.replace(/\/+$/, '')
const RemoteApp = resolveRemote(pathname)

/** 入口只负责按路径加载对应的远端应用，不含业务代码 */
export function App() {
  return (
    <Suspense fallback={<div style={placeholderStyle}>正在加载应用...</div>}>
      <RemoteApp />
    </Suspense>
  )
}
