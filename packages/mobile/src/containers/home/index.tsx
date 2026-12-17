import { createLazy } from '@platform/hooks'

export const HomeContainer = createLazy(() => import('./Home'))
