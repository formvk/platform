import { LoginContainer } from '@platform/mobile'
import { resolveRedirectPath, withRedirect } from '@platform/shared'
import { useNavigate, useSearchParams } from 'react-router'

export function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const redirect = resolveRedirectPath(searchParams.get('redirect'))

  return (
    <LoginContainer
      onBack={() => navigate('/')}
      onSuccess={() => navigate(redirect, { replace: true })}
      onRegister={() => navigate(withRedirect('/register', redirect))}
    />
  )
}
