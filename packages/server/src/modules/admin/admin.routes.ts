import { Hono } from 'hono'

import { createAdminHandlers } from './admin.handler'
import type { AdminService } from './admin.service'

/** 挂载在 /api/admin 下 */
export function createAdminRoutes(service: AdminService): Hono {
  const handlers = createAdminHandlers(service)
  const router = new Hono()

  router.get('/stats', handlers.stats)

  return router
}
