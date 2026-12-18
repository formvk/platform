import { HomeContainer } from '@platform/mobile'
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
