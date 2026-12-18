import { AppError, readBearerToken } from '@platform/hono'
import type { AuthUser } from '@platform/types'
import type { MiddlewareHandler } from 'hono'

import type { Db } from '../db'
import { getGlobalDb } from '../db'
import type { AppEnv } from '../shared/context'

/** 登录 / 注册不需要校验旧 token，避免过期 token 阻塞重新登录 */
const BOOTSTRAP_PATHS = new Set(['/api/auth/login', '/api/auth/register'])

export interface SessionMiddlewareOptions {
  /** 在全局库校验会话 token 是否有效并返回当前用户 */
  verifySession: (db: Db, token: string) => Promise<AuthUser>
}

/**
 * 全局会话中间件：打开全局库并解析 Bearer token。
 * - 公开入口（登录/注册）忽略 token；
 * - 其余请求携带 token 时校验会话并写入 context.user，无效 token 直接 401；
 * - 未携带 token 时不报错，由 authMiddleware / superAdminMiddleware 按需拦截。
 */
export function createSessionMiddleware(options: SessionMiddlewareOptions): MiddlewareHandler<AppEnv> {
  return async (context, next) => {
    const globalDb = await getGlobalDb()
    context.set('globalDb', globalDb)

    const token = readBearerToken(context.req.header('authorization'))

    if (token && !BOOTSTRAP_PATHS.has(context.req.path)) {
      try {
        context.set('user', await options.verifySession(globalDb, token))
      } catch (error) {
        if (error instanceof AppError) {
          throw new AppError('UNAUTHORIZED', '登录状态已失效，请重新登录')
        }

        throw error
      }
    }

    await next()
  }
}
