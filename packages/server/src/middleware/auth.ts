import type { AuthUser } from '@platform/types'
import type { MiddlewareHandler } from 'hono'

import type { AuthService } from '../modules/auth/auth.service'
import { readBearerToken } from '../shared/http'

/** 命中登录态校验的路由可以直接从上下文取用户 */
export interface AuthEnv {
  Variables: {
    user: AuthUser
  }
}

/** 需要登录的路由挂这个中间件：校验 bearer token 并把用户放进上下文 */
export function requireAuth(service: AuthService): MiddlewareHandler<AuthEnv> {
  return async (context, next) => {
    const user = await service.getCurrentUser(readBearerToken(context.req.header('authorization')))

    context.set('user', user)
    await next()
  }
}
