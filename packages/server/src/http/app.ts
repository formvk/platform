import type { PGlite } from '@electric-sql/pglite'
import { Hono } from 'hono'
import type { Context } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'

import type { AuthErrorCode } from '../auth/errors'
import { AuthError } from '../auth/errors'
import { readBearerToken, readCredentials } from '../auth/request'
import { createSessionToken } from '../auth/token'
import { createPgliteSessionRepository } from '../db/pglite/session-repository'
import { createPgliteStatsRepository } from '../db/pglite/stats-repository'
import { createPgliteUserRepository } from '../db/pglite/user-repository'
import { systemClock } from '../ports/clock'
import { createGetAdminSummary } from '../usecases/get-admin-summary'
import { createGetCurrentUser } from '../usecases/get-current-user'
import { createGetGreeting } from '../usecases/get-greeting'
import { createLoginUser } from '../usecases/login-user'
import { createLogoutUser } from '../usecases/logout-user'
import { createRegisterUser } from '../usecases/register-user'

export interface ServerAppOptions {
  /** 由各运行时注入：Node 用文件目录，浏览器用 IndexedDB */
  client: PGlite
}

/** 业务错误到 HTTP 状态码的映射，Node 与浏览器共用这一份 */
const AUTH_STATUS: Record<AuthErrorCode, ContentfulStatusCode> = {
  INVALID_INPUT: 400,
  EMAIL_TAKEN: 409,
  INVALID_CREDENTIALS: 401,
  UNAUTHORIZED: 401,
}

/**
 * 与运行时无关的 Hono 应用：只依赖 Web 标准的 Request / Response 与 PGlite，
 * Node 侧用 @hono/node-server 挂载，浏览器侧直接调用 app.fetch。
 */
export function createServerApp(options: ServerAppOptions): Hono {
  const users = createPgliteUserRepository(options.client)
  const sessions = createPgliteSessionRepository(options.client)
  const sessionDeps = { users, sessions, clock: systemClock, createToken: createSessionToken }

  const register = createRegisterUser(sessionDeps)
  const login = createLoginUser(sessionDeps)
  const getCurrentUser = createGetCurrentUser({ users, sessions, clock: systemClock })
  const logout = createLogoutUser(sessions)
  const getAdminSummary = createGetAdminSummary(createPgliteStatsRepository(options.client))
  const getGreeting = createGetGreeting(systemClock)

  const app = new Hono()

  app.get('/api/hello', context => context.json(getGreeting()))

  app.post('/api/auth/register', async context => {
    const session = await register(readCredentials(await readBody(context)))
    return context.json(session, 201)
  })

  app.post('/api/auth/login', async context => {
    const session = await login(readCredentials(await readBody(context)))
    return context.json(session)
  })

  app.get('/api/auth/me', async context => {
    const user = await getCurrentUser(readBearerToken(context.req.header('authorization')))
    return context.json(user)
  })

  app.post('/api/auth/logout', async context => {
    await logout(readBearerToken(context.req.header('authorization')))
    return context.json({ ok: true })
  })

  app.get('/api/admin/stats', async context => context.json(await getAdminSummary()))

  app.onError((error, context) => {
    if (error instanceof AuthError) {
      return context.json({ message: error.message }, AUTH_STATUS[error.code])
    }

    console.error('[server] 未处理异常', error)
    return context.json({ message: '服务器内部错误' }, 500)
  })

  return app
}

/** 请求体缺失或不是 JSON 时返回 undefined，交给 readCredentials 归一成空串报错 */
async function readBody(context: Context): Promise<unknown> {
  try {
    return await context.req.json()
  } catch {
    return undefined
  }
}
