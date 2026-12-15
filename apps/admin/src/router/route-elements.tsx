import { AdminHomePage, AdminSettingsPage } from '@platform/admin-pc'
import { useNavigate } from 'react-router'

export function HomeRoute() {
  const navigate = useNavigate()

  return <AdminHomePage onEnter={() => navigate('/settings')} />
}

export function SettingsRoute() {
  const navigate = useNavigate()

  return <AdminSettingsPage onBack={() => navigate('/')} />
}
