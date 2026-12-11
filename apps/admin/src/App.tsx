import { AdminHomePage } from '@platform/admin-pc'
import { ErrorBoundary } from '@platform/components'

export function App() {
  return (
    <ErrorBoundary>
      <AdminHomePage />
    </ErrorBoundary>
  )
}
