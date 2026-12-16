import { USER_STORE, count } from '@platform/shared'

import type { MockRoutes } from '../request'
import type { AdminSummaryResult } from '../types'

/** 概览域 mock：用户数取自 IndexedDB 实际注册数，其余字段固定，刷新后保持一致 */
export const adminSummaryMockRoutes: MockRoutes = {
  'GET /admin/stats': async (): Promise<AdminSummaryResult> => ({
    users: await count(USER_STORE),
    forms: 8,
    submissions: 236,
  }),
}
