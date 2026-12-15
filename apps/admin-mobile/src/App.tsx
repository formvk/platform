import { AdminMobileHomePage } from '@platform/admin-mobile'
import { ErrorBoundary } from '@platform/components'

export function App() {
  return (
    <ErrorBoundary>
      <AdminMobileHomePage />
    </ErrorBoundary>
  )
}
