import { useAuthState } from '@platform/admin-core'
import { LoginContainer } from '@platform/admin-pc'
import { resolveRedirectPath } from '@platform/shared'
import { Navigate, useNavigate, useSearchParams } from 'react-router'

/** 配置后台登录页：登录成功后回跳原路径，默认进入 /global */
export function LoginPage() {
  const auth = useAuthState()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const redirect = resolveRedirectPath(searchParams.get('redirect'), '/global')

  if (auth.ready && auth.signedIn) {
    return <Navigate to={redirect} replace />
  }

  return <LoginContainer onSuccess={() => navigate(redirect, { replace: true })} />
}
