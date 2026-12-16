import { adminSummaryMockRoutes } from './admin-summary'

/** 各业务域 mock 路由的合集，request 在 VITE_MOCK=1 时用它替换 axios adapter */
export const mockRoutes = { ...adminSummaryMockRoutes }
