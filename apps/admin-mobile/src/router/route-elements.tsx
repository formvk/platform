import { AdminMobileHomePage, AdminMobileSettingsPage } from '@platform/admin-mobile'
import { useNavigate } from 'react-router'

export function HomeRoute() {
  const navigate = useNavigate()

  return <AdminMobileHomePage onEnter={() => navigate('/settings')} />
}

export function SettingsRoute() {
  const navigate = useNavigate()

  return <AdminMobileSettingsPage onBack={() => navigate('/')} />
}
