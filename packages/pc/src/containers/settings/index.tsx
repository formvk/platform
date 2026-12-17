import { createLazy } from '@platform/hooks'

export const SettingsContainer = createLazy(() => import('./Settings'))
