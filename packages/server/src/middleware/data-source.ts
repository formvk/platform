import { AppError } from '@platform/hono'
import type { MiddlewareHandler } from 'hono'

import { DEFAULT_DATA_SOURCE_ID, getDataSource, isValidDataSourceId } from '../db'
import type { AppEnv } from '../shared/context'

/** 请求头名称：按请求切换租户/数据源，缺省落到 default */
export const DATA_SOURCE_HEADER = 'x-data-source-id'

/**
 * 请求级数据源解析：读取请求头并写入 context.db / context.dataSourceId。
 * 本地演示直接信任请求头；生产环境应改为从登录会话/租户映射解析数据源并做权限校验。
 */
export const dataSourceMiddleware: MiddlewareHandler<AppEnv> = async (context, next) => {
  const dataSourceId = context.req.header(DATA_SOURCE_HEADER)?.trim() || DEFAULT_DATA_SOURCE_ID

  if (!isValidDataSourceId(dataSourceId)) {
    throw new AppError('INVALID_INPUT', '数据源标识不合法：仅支持字母、数字、下划线和连字符，最长 64 位')
  }

  const db = await getDataSource(dataSourceId)
  context.set('dataSourceId', dataSourceId)
  context.set('db', db)
  await next()
}
