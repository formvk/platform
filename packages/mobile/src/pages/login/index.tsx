import { createLazy } from '@platform/hooks'

export const LoginContainer = createLazy(() => import('./Login'))
