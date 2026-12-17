import { HomeContainer, LoginContainer, RegisterContainer, SettingsContainer } from '@platform/mobile'
import { useNavigate } from 'react-router'

export function HomeRoute() {
  const navigate = useNavigate()

  return (
    <HomeContainer
      onEnter={() => navigate('/settings')}
      onLogin={() => navigate('/login')}
      onRegister={() => navigate('/register')}
    />
  )
}

export function LoginRoute() {
  const navigate = useNavigate()

  return (
    <LoginContainer
      onBack={() => navigate('/')}
      onSuccess={() => navigate('/')}
      onRegister={() => navigate('/register')}
    />
  )
}

export function RegisterRoute() {
  const navigate = useNavigate()

  return (
    <RegisterContainer
      onBack={() => navigate('/')}
      onSuccess={() => navigate('/')}
      onLogin={() => navigate('/login')}
    />
  )
}

export function SettingsRoute() {
  const navigate = useNavigate()

  return <SettingsContainer onBack={() => navigate('/')} />
}
