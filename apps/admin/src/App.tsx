import { AdminRootProvider, useAdminRootCreator } from '@platform/admin-core'
import { ErrorBoundary } from '@platform/components'
import { RouterProvider } from 'react-router'

import { router } from './router/routes'

export default function App() {
  const root = useAdminRootCreator()

  return (
    <ErrorBoundary>
      <AdminRootProvider value={root}>
        <RouterProvider router={router} />
      </AdminRootProvider>
    </ErrorBoundary>
  )
}
