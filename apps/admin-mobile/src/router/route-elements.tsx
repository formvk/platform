import { HomeContainer, SettingsContainer } from '@platform/admin-mobile'
import { useNavigate } from 'react-router'

export function HomeRoute() {
  const navigate = useNavigate()

  return <HomeContainer onEnter={() => navigate('/settings')} />
}

export function SettingsRoute() {
  const navigate = useNavigate()

  return <SettingsContainer onBack={() => navigate('/')} />
}
