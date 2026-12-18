import { useAuthState } from '@platform/core'
import { ProfileContainer } from '@platform/mobile'
import { SpinLoading } from 'antd-mobile'
import { Navigate, useLocation, useNavigate } from 'react-router'

/** 个人中心页：未登录时跳转登录并在成功后回跳 */
export function ProfilePage() {
  const state = useAuthState()
  const navigate = useNavigate()
  const location = useLocation()

  if (!state.ready) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}>
        <SpinLoading />
      </div>
    )
  }

  if (!state.signedIn) {
    const redirect = `${location.pathname}${location.search}`
    return <Navigate to={`/login?redirect=${encodeURIComponent(redirect)}`} replace />
  }

  return <ProfileContainer onBack={() => navigate('/')} />
}
