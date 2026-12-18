import { AppError, readBearerToken } from '@platform/hono'
import type { AuthUser } from '@platform/types'
import type { MiddlewareHandler } from 'hono'

import type { Db } from '../db'
import { DEFAULT_DATA_SOURCE_ID, getDataSource, isDataSourceRegistered, isValidDataSourceId } from '../db'
import { parseSessionToken } from '../lib/token'
import type { AppEnv } from '../shared/context'

/** 请求头名称：登录/注册等未登录场景用它指定目标租户，默认落到 default */
export const DATA_SOURCE_HEADER = 'x-data-source-id'

/** 未登录也允许选择租户数据源的入口：只有登录与注册，用于引导签发绑定数据源的会话 token */
const BOOTSTRAP_DATA_SOURCE_PATHS = new Set(['/api/auth/login', '/api/auth/register'])

export interface DataSourceMiddlewareOptions {
  /** 校验会话 token 在目标数据源中是否有效，并返回当前用户（用于非默认数据源的权限校验） */
  verifySession: (db: Db, token: string) => Promise<AuthUser>
}

/**
 * 请求级数据源解析与权限校验：
 * - 非 bootstrap 请求若携带 Bearer token，数据源以 token 中绑定的数据源为准，并校验请求头不能与它冲突；
 * - 携带 token 时无论默认还是租户数据源都校验会话真实有效，并把当前用户写入 context.user；
 * - 只允许打开服务端登记过的数据源，请求头不能凭空创建任意租户库；
 * - 未携带 token 时默认数据源放行，非默认数据源需要先登录。
 */
export function createDataSourceMiddleware(options: DataSourceMiddlewareOptions): MiddlewareHandler<AppEnv> {
  return async (context, next) => {
    const header = context.req.header(DATA_SOURCE_HEADER)?.trim()

    if (header && !isValidDataSourceId(header)) {
      throw new AppError('INVALID_INPUT', '数据源标识不合法：仅支持字母、数字、下划线和连字符，最长 64 位')
    }

    const headerId = header || undefined
    const token = readBearerToken(context.req.header('authorization'))
    const isBootstrap = BOOTSTRAP_DATA_SOURCE_PATHS.has(context.req.path)
    let dataSourceId: string

    if (isBootstrap) {
      // 登录/注册尚未持有租户会话，允许通过请求头选择已登记的目标租户库
      dataSourceId = headerId ?? DEFAULT_DATA_SOURCE_ID
    } else if (token) {
      const parsed = parseSessionToken(token)

      if (!parsed || !isValidDataSourceId(parsed.dataSourceId)) {
        throw new AppError('UNAUTHORIZED', '登录状态不合法，请重新登录')
      }

      if (headerId && headerId !== parsed.dataSourceId) {
        throw new AppError('UNAUTHORIZED', '数据源标识与登录会话不一致')
      }

      // 数据源由会话 token 决定，不再信任客户端单独传来的请求头
      dataSourceId = parsed.dataSourceId
    } else {
      dataSourceId = headerId ?? DEFAULT_DATA_SOURCE_ID

      if (dataSourceId !== DEFAULT_DATA_SOURCE_ID) {
        throw new AppError('UNAUTHORIZED', '访问该数据源需要登录')
      }
    }

    if (!isDataSourceRegistered(dataSourceId)) {
      // 统一返回 401，避免通过 400/401 状态码差异探测租户是否已登记
      if (isBootstrap) {
        throw new AppError('UNAUTHORIZED', '数据源不存在或未启用')
      }

      throw new AppError('UNAUTHORIZED', token ? '登录状态已失效，请重新登录' : '访问该数据源需要登录')
    }

    const db = await getDataSource(dataSourceId)

    if (!isBootstrap && token) {
      // 任何数据源都必须验证会话真实有效，避免过期或伪造 token 绕过鉴权
      context.set('user', await options.verifySession(db, token))
    }

    context.set('dataSourceId', dataSourceId)
    context.set('db', db)
    await next()
  }
}
