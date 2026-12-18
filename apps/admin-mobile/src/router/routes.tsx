import { resolveRouterBase } from '@platform/shared'
import { createBrowserRouter, Navigate } from 'react-router'

import { HomePage, SettingsPage } from '../pages'

export const router = createBrowserRouter(
  [
    { path: '/', element: <HomePage /> },
    { path: '/settings', element: <SettingsPage /> },
    { path: '*', element: <Navigate to="/" replace /> },
  ],
  { basename: resolveRouterBase(import.meta.env.BASE_URL, '/platform/admin/', window.location.pathname) }
)
