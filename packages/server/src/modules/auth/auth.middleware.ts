import type { MiddlewareHandler } from 'hono'
import { resolveClass } from 'server/decorators'
import type { AppEnv } from 'server/shared/context'
import { readBearerToken } from 'server/shared/http'

import { AuthService } from './auth.service'

/** 鉴权中间件：校验 Bearer token 并把当前用户写进 context.user，可挂在控制器或单个方法上 */
export const authMiddleware: MiddlewareHandler<AppEnv> = async (context, next) => {
  const token = readBearerToken(context.req.header('authorization'))
  context.set('user', await resolveClass(AuthService).getCurrentUser(token))
  await next()
}
