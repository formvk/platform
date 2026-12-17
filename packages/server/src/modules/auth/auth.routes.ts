import { Hono } from 'hono'
import type { AuthEnv } from 'server/middleware/auth'
import { requireAuth } from 'server/middleware/auth'

import { createAuthHandlers } from './auth.handler'
import type { AuthService } from './auth.service'

/** 挂载在 /api/auth 下，只做声明式绑定 */
export function createAuthRoutes(service: AuthService): Hono<AuthEnv> {
  const handlers = createAuthHandlers(service)
  const router = new Hono<AuthEnv>()

  router.post('/register', handlers.register)
  router.post('/login', handlers.login)
  router.get('/me', requireAuth(service), handlers.me)
  router.post('/logout', handlers.logout)

  return router
}
