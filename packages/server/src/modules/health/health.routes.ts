import { Hono } from 'hono'

import { HealthHandlers } from './health.handler'
import type { HealthService } from './health.service'

/** 挂载在 /api 下，提供 /api/hello */
export function createHealthRoutes(service: HealthService): Hono {
  const handlers = new HealthHandlers(service)
  const router = new Hono()

  router.get('/hello', handlers.hello)

  return router
}
