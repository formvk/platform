import { useAuthState } from '@platform/admin-core'
import { LoginContainer } from '@platform/admin-mobile'
import { resolveRedirectPath } from '@platform/shared'
import { Navigate, useNavigate, useSearchParams } from 'react-router'

/** 配置后台移动端登录页 */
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
