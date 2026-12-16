import { Hono } from 'hono'

import { getDb } from './db'
import { systemClock } from './lib/clock'
import { createSessionToken } from './lib/token'
import type { AuthEnv } from './middleware/auth'
import { errorHandler } from './middleware/error'
import { createAdminRepository } from './modules/admin/admin.repository'
import { createAdminRoutes } from './modules/admin/admin.routes'
import { createAdminService } from './modules/admin/admin.service'
import { createAuthRepository } from './modules/auth/auth.repository'
import { createAuthRoutes } from './modules/auth/auth.routes'
import { createAuthService } from './modules/auth/auth.service'
import { createHealthRoutes } from './modules/health/health.routes'
import { createHealthService } from './modules/health/health.service'

/**
 * 与运行时无关的 Hono 应用：只依赖 Web 标准的 Request / Response 与 PGlite，
 * Node 侧用 @hono/node-server 挂载，浏览器侧直接调用 app.fetch。
 */
export function createServerApp(): Hono<AuthEnv> {
  const db = getDb()
  const authService = createAuthService({
    repository: createAuthRepository(db),
    clock: systemClock,
    createToken: createSessionToken,
  })
  const adminService = createAdminService(createAdminRepository(db))
  const healthService = createHealthService(systemClock)

  const app = new Hono<AuthEnv>()

  app.onError(errorHandler)
  app.route('/api', createHealthRoutes(healthService))
  app.route('/api/auth', createAuthRoutes(authService))
  app.route('/api/admin', createAdminRoutes(adminService))

  return app
}
