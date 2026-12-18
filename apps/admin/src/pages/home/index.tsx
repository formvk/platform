import { HomeContainer } from '@platform/admin-pc'
import { useNavigate } from 'react-router'

export function HomePage() {
  const navigate = useNavigate()

  return <HomeContainer onEnter={() => navigate('/settings')} />
}
