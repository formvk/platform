import { Hono } from 'hono'

import { AdminHandlers } from './admin.handler'
import type { AdminService } from './admin.service'

/** 挂载在 /api/admin 下 */
export function createAdminRoutes(service: AdminService): Hono {
  const handlers = new AdminHandlers(service)
  const router = new Hono()

  router.get('/stats', handlers.stats)

  return router
}
