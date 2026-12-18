import { AppError } from '@platform/hono'
import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from 'server/shared/context'

/** 鉴权中间件：全局 dataSourceMiddleware 已校验 token 并写入 context.user，这里只校验登录态是否存在 */
export const authMiddleware: MiddlewareHandler<AppEnv> = async (context, next) => {
  if (!context.get('user')) {
    throw new AppError('UNAUTHORIZED', '请先登录')
  }

  await next()
}
