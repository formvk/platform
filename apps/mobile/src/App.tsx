import { ErrorBoundary } from '@platform/components'
import { RootProvider, useRootCreator } from '@platform/core'
import { OptionsProvider } from '@platform/mobile'
import { RouterProvider } from 'react-router'

import { router } from './router/routes'

export default function App() {
  const root = useRootCreator()

  return (
    <ErrorBoundary>
      <OptionsProvider>
        <RootProvider value={root}>
          <RouterProvider router={router} />
        </RootProvider>
      </OptionsProvider>
    </ErrorBoundary>
  )
}
