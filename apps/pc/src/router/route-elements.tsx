import { HomePage, LoginPage, RegisterPage, SettingsPage } from '@platform/pc'
import { useNavigate } from 'react-router'

export function HomeRoute() {
  const navigate = useNavigate()

  return (
    <HomePage
      onEnter={() => navigate('/settings')}
      onLogin={() => navigate('/login')}
      onRegister={() => navigate('/register')}
    />
  )
}

export function LoginRoute() {
  const navigate = useNavigate()

  return (
    <LoginPage onBack={() => navigate('/')} onSuccess={() => navigate('/')} onRegister={() => navigate('/register')} />
  )
}

export function RegisterRoute() {
  const navigate = useNavigate()

  return (
    <RegisterPage onBack={() => navigate('/')} onSuccess={() => navigate('/')} onLogin={() => navigate('/login')} />
  )
}

export function SettingsRoute() {
  const navigate = useNavigate()

  return <SettingsPage onBack={() => navigate('/')} />
}
