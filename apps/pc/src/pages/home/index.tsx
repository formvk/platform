import { HomeContainer } from '@platform/pc'
import { useNavigate } from 'react-router'

export function HomePage() {
  const navigate = useNavigate()

  return (
    <HomeContainer
      onEnter={() => navigate('/settings')}
      onLogin={() => navigate('/login')}
      onProfile={() => navigate('/profile')}
      onRegister={() => navigate('/register')}
    />
  )
}
