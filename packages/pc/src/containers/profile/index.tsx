import { createLazy } from '@platform/hooks'

export const ProfileContainer = createLazy(() => import('./Profile'))
