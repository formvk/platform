import type { AuthUser } from '@platform/types'
import type { Context } from 'hono'

import type { Db } from '../db'

/** 请求上下文变量：鉴权、数据源等请求级数据统一经中间件写进 context，不放进 DI 容器 */
export interface AppVariables {
  user: AuthUser
  /** 当前请求选中的数据源标识，缺省为 default */
  dataSourceId: string
  /** 当前请求所属的 Db，由 dataSourceMiddleware 解析后写入，控制器显式传给 service/repository */
  db: Db
}

export type AppEnv = { Variables: AppVariables }

export type AppContext = Context<AppEnv>
