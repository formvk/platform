import { MobileHomePage, MobileSettingsPage } from '@platform/mobile'
import { useNavigate } from 'react-router'

export function HomeRoute() {
  const navigate = useNavigate()

  return <MobileHomePage onEnter={() => navigate('/settings')} />
}

export function SettingsRoute() {
  const navigate = useNavigate()

  return <MobileSettingsPage onBack={() => navigate('/')} />
}
