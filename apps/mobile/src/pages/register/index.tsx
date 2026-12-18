import { RegisterContainer } from '@platform/mobile'
import { resolveRedirectPath, withRedirect } from '@platform/shared'
import { useNavigate, useSearchParams } from 'react-router'

export function RegisterPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const redirect = resolveRedirectPath(searchParams.get('redirect'))

  return (
    <RegisterContainer
      onBack={() => navigate('/')}
      onSuccess={() => navigate(redirect, { replace: true })}
      onLogin={() => navigate(withRedirect('/login', redirect))}
    />
  )
}
