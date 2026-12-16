import type { MockRoutes } from '../request'
import { authMockRoutes } from './auth'
import { greetingMockRoutes } from './greeting'

/** 各业务域 mock 路由的合集，request 在 VITE_MOCK=1 时用它替换 axios adapter */
export const mockRoutes: MockRoutes = { ...authMockRoutes, ...greetingMockRoutes }
