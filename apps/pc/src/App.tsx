import { ErrorBoundary } from '@platform/components'
import { RootProvider, useRootCreator } from '@platform/core'
import { OptionsProvider } from '@platform/pc'
import { RouterProvider } from 'react-router'

import { router } from './router/routes'

export default function App() {
  const root = useRootCreator()

  return (
    <ErrorBoundary>
      <RootProvider value={root}>
        <OptionsProvider>
          <RouterProvider router={router} />
        </OptionsProvider>
      </RootProvider>
    </ErrorBoundary>
  )
}
