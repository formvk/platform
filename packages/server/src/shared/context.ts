import type { AuthUser, WorkspaceRole, WorkspaceType } from '@platform/types'
import type { Context } from 'hono'

import type { Db } from '../db'

/** 请求上下文变量：鉴权、全局库与工作空间库统一经中间件写进 context，不放进 DI 容器 */
export interface AppVariables {
  user: AuthUser
  /** 全局库：用户、会话与工作空间元信息 */
  globalDb: Db
  /** 当前工作空间库：仅工作空间中间件写入 */
  db: Db
  /** 当前请求选中的工作空间标识（缺省为当前用户个人空间） */
  workspaceId: string
  /** 当前用户在工作空间内的角色 */
  workspaceRole: WorkspaceRole
  /** 当前工作空间类型：个人空间不支持成员管理与所有权转让 */
  workspaceType: WorkspaceType
}

export type AppEnv = { Variables: AppVariables }

export type AppContext = Context<AppEnv>
