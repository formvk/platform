import { readBearerToken, resolveFromContext } from '@platform/hono'
import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from 'server/shared/context'

import { AuthService } from './auth.service'

/** 鉴权中间件：校验 Bearer token 并把当前用户写进 context.user，可挂在控制器或单个方法上 */
export const authMiddleware: MiddlewareHandler<AppEnv> = async (context, next) => {
  const token = readBearerToken(context.req.header('authorization'))
  context.set('user', await resolveFromContext(context, AuthService).getCurrentUser(context.get('db'), token))
  await next()
}
