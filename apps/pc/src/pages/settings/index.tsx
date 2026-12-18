import { SettingsContainer } from '@platform/pc'
import { useNavigate } from 'react-router'

export function SettingsPage() {
  const navigate = useNavigate()

  return <SettingsContainer onBack={() => navigate('/')} />
}
