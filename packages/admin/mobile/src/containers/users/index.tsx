import { createLazy } from '@platform/hooks'

export const UsersContainer = createLazy(() => import('./Users'))
