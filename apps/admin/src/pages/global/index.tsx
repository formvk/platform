import { useAuth, useAuthState } from '@platform/admin-core'
import { GlobalContainer } from '@platform/admin-pc'
import { Button, Result, Spin } from 'antd'
import { Navigate, useLocation, useNavigate } from 'react-router'

import { GlobalLayout } from '../../layouts'

/** 配置后台全局概览页：仅超级管理员可访问 */
export function GlobalPage() {
  const auth = useAuth()
  const state = useAuthState()
  const navigate = useNavigate()
  const location = useLocation()

  const handleLogout = async () => {
    await auth.logout()
    void navigate('/login', { replace: true })
  }

  if (!state.ready) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}>
        <Spin />
      </div>
    )
  }

  if (!state.signedIn) {
    const redirect = `${location.pathname}${location.search}`
    return <Navigate to={`/login?redirect=${encodeURIComponent(redirect)}`} replace />
  }

  if (!state.isSuperAdmin) {
    return (
      <Result
        extra={<Button onClick={handleLogout}>退出登录</Button>}
        status="403"
        subTitle="仅超级管理员可访问配置后台全局管理。"
        title="无权限访问"
      />
    )
  }

  return (
    <GlobalLayout>
      <GlobalContainer />
    </GlobalLayout>
  )
}
