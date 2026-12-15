import { MobileHomePage, MobileLoginPage, MobileRegisterPage, MobileSettingsPage } from '@platform/mobile'
import { useNavigate } from 'react-router'

export function HomeRoute() {
  const navigate = useNavigate()

  return (
    <MobileHomePage
      onEnter={() => navigate('/settings')}
      onLogin={() => navigate('/login')}
      onRegister={() => navigate('/register')}
    />
  )
}

export function LoginRoute() {
  const navigate = useNavigate()

  return (
    <MobileLoginPage
      onBack={() => navigate('/')}
      onSuccess={() => navigate('/')}
      onRegister={() => navigate('/register')}
    />
  )
}

export function RegisterRoute() {
  const navigate = useNavigate()

  return (
    <MobileRegisterPage
      onBack={() => navigate('/')}
      onSuccess={() => navigate('/')}
      onLogin={() => navigate('/login')}
    />
  )
}

export function SettingsRoute() {
  const navigate = useNavigate()

  return <MobileSettingsPage onBack={() => navigate('/')} />
}
