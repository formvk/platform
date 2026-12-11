import { ErrorBoundary } from '@platform/components'
import { MobileHomePage } from '@platform/mobile'

export function App() {
  return (
    <ErrorBoundary>
      <MobileHomePage />
    </ErrorBoundary>
  )
}
