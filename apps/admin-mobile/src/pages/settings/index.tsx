import { SettingsContainer } from '@platform/admin-mobile'
import { useNavigate } from 'react-router'

export function SettingsPage() {
  const navigate = useNavigate()

  return <SettingsContainer onBack={() => navigate('/')} />
}
