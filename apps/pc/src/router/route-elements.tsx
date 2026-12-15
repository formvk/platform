import { HomePage, SettingsPage } from '@platform/pc'
import { useNavigate } from 'react-router'

export function HomeRoute() {
  const navigate = useNavigate()

  return <HomePage onEnter={() => navigate('/settings')} />
}

export function SettingsRoute() {
  const navigate = useNavigate()

  return <SettingsPage onBack={() => navigate('/')} />
}
