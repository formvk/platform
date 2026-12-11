import { ErrorBoundary } from '@platform/components'
import { HomePage } from '@platform/pc'

export function App() {
  return (
    <ErrorBoundary>
      <HomePage />
    </ErrorBoundary>
  )
}
