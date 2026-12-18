import { Component, lazy, Suspense, type CSSProperties, type ReactNode } from 'react'

import { resolveRemote } from './resolve-remote'

const placeholderStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: '100vh',
  color: 'rgba(0, 0, 0, 0.45)',
}

const remoteApps = {
  pc: lazy(() => import('pc/App')),
  m: lazy(() => import('m/App')),
  admin: lazy(() => import('admin/App')),
  adminM: lazy(() => import('adminM/App')),
}

const MOBILE_UA = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS|Windows Phone|MicroMessenger/i

// 聚合路径（如 /platform/settings）不改 URL，由远端按聚合前缀计算路由 basename
const RemoteApp = remoteApps[resolveRemote(window.location.pathname, MOBILE_UA.test(navigator.userAgent))]

interface RemoteErrorBoundaryProps {
  children: ReactNode
}

interface RemoteErrorBoundaryState {
  error: Error | null
}

/** 远端入口加载失败时给出可刷新兜底，避免整个聚合入口白屏 */
class RemoteErrorBoundary extends Component<RemoteErrorBoundaryProps, RemoteErrorBoundaryState> {
  state: RemoteErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: unknown): RemoteErrorBoundaryState {
    return { error: error instanceof Error ? error : new Error('应用加载失败') }
  }

  render() {
    if (this.state.error) {
      return (
        <div style={placeholderStyle}>
          <button type="button" onClick={() => window.location.reload()}>
            应用加载失败，点击刷新重试
          </button>
        </div>
      )
    }

    return this.props.children
  }
}

/** 入口只负责按路径加载对应的远端应用，不含业务代码 */
export default function App() {
  return (
    <RemoteErrorBoundary>
      <Suspense fallback={<div style={placeholderStyle}>正在加载应用...</div>}>
        <RemoteApp />
      </Suspense>
    </RemoteErrorBoundary>
  )
}
