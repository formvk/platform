import { ErrorBoundary } from '@platform/components'
import { RouterProvider } from 'react-router'

import { router } from './router/routes'

export default function App() {
  return (
    <ErrorBoundary>
      <RouterProvider router={router} />
    </ErrorBoundary>
  )
}
