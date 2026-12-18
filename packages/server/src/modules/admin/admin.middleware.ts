import { AppError } from '@platform/hono'
import { UserRole } from '@platform/types'
import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from 'server/shared/context'

/** 超级管理员校验：必须在 authMiddleware 之后执行 */
export const superAdminMiddleware: MiddlewareHandler<AppEnv> = async (context, next) => {
  if (context.get('user').role !== UserRole.SuperAdmin) {
    throw new AppError('FORBIDDEN', '仅超级管理员可访问')
  }

  await next()
}
