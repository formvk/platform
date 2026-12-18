import { resolveRouterBase } from '@platform/shared'
import { createBrowserRouter, Navigate } from 'react-router'

import { HomePage, LoginPage, ProfilePage, RegisterPage, SettingsPage, SharedPage } from '../pages'

export const router = createBrowserRouter(
  [
    { path: '/', element: <HomePage /> },
    { path: '/login', element: <LoginPage /> },
    { path: '/register', element: <RegisterPage /> },
    { path: '/profile', element: <ProfilePage /> },
    { path: '/settings', element: <SettingsPage /> },
    { path: '/shared', element: <SharedPage /> },
    { path: '*', element: <Navigate to="/" replace /> },
  ],
  { basename: resolveRouterBase(import.meta.env.BASE_URL, '/platform/', window.location.pathname) }
)
