import { AppError, resolveFromContext } from '@platform/hono'
import { WorkspaceType } from '@platform/types'
import type { MiddlewareHandler } from 'hono'
import { getWorkspaceDb, isValidDataSourceId } from 'server/db'
import type { AppContext, AppEnv } from 'server/shared/context'

import { MembersRepository } from '../members/members.repository'
import { WorkspaceRepository } from './workspace.repository'

/** 请求头名称：携带当前工作空间 id；缺省时服务端按当前用户个人空间解析 */
export const WORKSPACE_HEADER = 'x-workspace-id'

/**
 * 工作空间中间件：解析当前工作空间（请求头或默认个人空间），
 * 校验工作空间存在且当前用户是成员后，把工作空间库写入 context.db。
 */
export const workspaceMiddleware: MiddlewareHandler<AppEnv> = async (context, next) => {
  const user = context.get('user')

  if (!user) {
    throw new AppError('UNAUTHORIZED', '请先登录')
  }

  const header = context.req.header(WORKSPACE_HEADER)?.trim()

  if (header && !isValidDataSourceId(header)) {
    throw new AppError('INVALID_INPUT', '工作空间标识不合法：仅支持字母、数字、下划线和连字符，最长 64 位')
  }

  const workspaceId = header || user.personalWorkspaceId
  const globalDb = context.get('globalDb')
  const workspaces = resolveFromContext(context, WorkspaceRepository)
  const workspace = await workspaces.findById(globalDb, workspaceId)

  if (!workspace) {
    throw new AppError('NOT_FOUND', '工作空间不存在')
  }

  const workspaceDb = await getWorkspaceDb(workspaceId)
  const members = resolveFromContext(context, MembersRepository)
  const member = await members.findMember(workspaceDb, user.id)

  if (!member) {
    throw new AppError('FORBIDDEN', '无权访问该工作空间')
  }

  context.set('workspaceId', workspaceId)
  context.set('workspaceRole', member.role)
  context.set('workspaceType', workspace.type)
  context.set('db', workspaceDb)
  await next()
}

/** 成员管理、管理员与所有权接口只允许团队工作空间调用 */
export function assertTeamWorkspace(context: AppContext): void {
  if (context.get('workspaceType') !== WorkspaceType.Team) {
    throw new AppError('FORBIDDEN', '个人工作空间不支持该操作')
  }
}
