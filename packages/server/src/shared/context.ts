import type { AuthUser } from '@platform/types'
import type { Context } from 'hono'

/** 请求上下文变量：鉴权中间件把当前用户写进 context，控制器直接读取 */
export interface AppVariables {
  user: AuthUser
}

export type AppEnv = { Variables: AppVariables }

export type AppContext = Context<AppEnv>
