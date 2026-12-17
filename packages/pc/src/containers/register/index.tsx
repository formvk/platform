import { createLazy } from '@platform/hooks'

export const RegisterContainer = createLazy(() => import('./Register'))
