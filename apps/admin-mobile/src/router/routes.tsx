import { resolveRouterBase } from '@platform/shared'
import { createBrowserRouter, Navigate } from 'react-router'

import { HomeRoute, SettingsRoute } from './route-elements'

export const router = createBrowserRouter(
  [
    { path: '/', element: <HomeRoute /> },
    { path: '/settings', element: <SettingsRoute /> },
    { path: '*', element: <Navigate to="/" replace /> },
  ],
  { basename: resolveRouterBase(import.meta.env.BASE_URL, '/platform/admin/', window.location.pathname) }
)
