import { resolveRouterBase } from '@platform/shared'
import { createBrowserRouter, Navigate } from 'react-router'

import { GlobalPage, LoginPage, UsersPage } from '../pages'

export const router = createBrowserRouter(
  [
    { path: '/login', element: <LoginPage /> },
    { path: '/global', element: <GlobalPage /> },
    { path: '/global/users', element: <UsersPage /> },
    { path: '/', element: <Navigate to="/global" replace /> },
    { path: '/settings', element: <Navigate to="/global" replace /> },
    { path: '*', element: <Navigate to="/global" replace /> },
  ],
  { basename: resolveRouterBase(import.meta.env.BASE_URL, '/platform/admin/', window.location.pathname) }
)
