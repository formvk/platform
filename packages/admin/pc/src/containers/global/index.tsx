import { createLazy } from '@platform/hooks'

export const GlobalContainer = createLazy(() => import('./Global'))
