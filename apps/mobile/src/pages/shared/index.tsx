import { useAuthState, useWorkspace, useWorkspaceState } from '@platform/core'
import { resolveSharedPath } from '@platform/shared'
import { SpinLoading, Toast } from 'antd-mobile'
import { useEffect, useRef } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'

/** 分享链接入口：/shared?workspaceId=<id>&path=<path>，校验可访问后切空间并跳转目标页 */
export function SharedPage() {
  const auth = useAuthState()
  const workspace = useWorkspace()
  const workspaceState = useWorkspaceState()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const workspaceId = searchParams.get('workspaceId')
  const target = resolveSharedPath(searchParams.get('path'))
  const started = useRef(false)

  useEffect(() => {
    if (!auth.ready || !auth.signedIn || started.current) {
      return
    }

    if (workspaceState.error) {
      started.current = true
      Toast.show('工作空间加载失败，已回到个人空间')
      void navigate('/', { replace: true })
      return
    }

    if (workspaceState.loading || !workspaceState.loaded) {
      return
    }

    started.current = true
    void workspace.applyShared(workspaceId).then(applied => {
      if (applied) {
        void navigate(target, { replace: true })
        return
      }

      Toast.show('分享链接无效或无权访问，已回到个人空间')
      void navigate('/', { replace: true })
    })
  }, [
    auth.ready,
    auth.signedIn,
    workspaceState.loading,
    workspaceState.loaded,
    workspaceState.error,
    workspaceId,
    target,
    workspace,
    navigate,
  ])

  if (!auth.ready) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}>
        <SpinLoading />
      </div>
    )
  }

  if (!auth.signedIn) {
    const redirect = `${location.pathname}${location.search}`
    return <Navigate to={`/login?redirect=${encodeURIComponent(redirect)}`} replace />
  }

  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}>
      <SpinLoading />
    </div>
  )
}
