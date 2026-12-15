import { resolveRouterBase } from '@platform/shared'
import { createBrowserRouter, Navigate } from 'react-router'

import { HomeRoute, LoginRoute, RegisterRoute, SettingsRoute } from './route-elements'

export const router = createBrowserRouter(
  [
    { path: '/', element: <HomeRoute /> },
    { path: '/login', element: <LoginRoute /> },
    { path: '/register', element: <RegisterRoute /> },
    { path: '/settings', element: <SettingsRoute /> },
    { path: '*', element: <Navigate to="/" replace /> },
  ],
  { basename: resolveRouterBase(import.meta.env.BASE_URL, '/platform/', window.location.pathname) }
)
