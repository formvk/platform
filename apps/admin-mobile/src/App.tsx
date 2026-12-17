import { AdminRootProvider, useAdminRootCreator } from '@platform/admin-core'
import { OptionsProvider } from '@platform/admin-mobile'
import { ErrorBoundary } from '@platform/components'
import { RouterProvider } from 'react-router'

import { router } from './router/routes'

export default function App() {
  const root = useAdminRootCreator()

  return (
    <ErrorBoundary>
      <OptionsProvider>
        <AdminRootProvider value={root}>
          <RouterProvider router={router} />
        </AdminRootProvider>
      </OptionsProvider>
    </ErrorBoundary>
  )
}
