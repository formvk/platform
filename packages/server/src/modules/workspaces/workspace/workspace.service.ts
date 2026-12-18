import { AppError, Inject, Injectable } from '@platform/hono'
import { UserRole, WorkspaceRole, WorkspaceType } from '@platform/types'
import type { AuthUser, WorkspaceSummary } from '@platform/types'
import type { Db } from 'server/db'
import { getWorkspaceDb } from 'server/db'
import type { Clock } from 'server/lib/clock'
import { ClockSymbol } from 'server/lib/clock'
import { WorkspaceIdSymbol } from 'server/lib/token'

import { MembersRepository } from '../members/members.repository'
import type { WorkspaceRecord } from './workspace.repository'
import { WorkspaceRepository } from './workspace.repository'

function toSummary(workspace: WorkspaceRecord, role: WorkspaceRole): WorkspaceSummary {
  return {
    id: workspace.id,
    name: workspace.name,
    type: workspace.type,
    role,
    ownerId: workspace.ownerId,
    createdAt: workspace.createdAt,
  }
}

/** 工作空间基础业务：列表、创建团队空间、当前空间改名与空间库初始化 */
@Injectable()
export class WorkspaceService {
  @Inject(WorkspaceRepository)
  private readonly workspaces!: WorkspaceRepository

  @Inject(MembersRepository)
  private readonly members!: MembersRepository

  @Inject(ClockSymbol)
  private readonly clock!: Clock

  @Inject(WorkspaceIdSymbol)
  private readonly createWorkspaceId!: () => string

  /** 我的工作空间：个人空间按 owner 归属，团队空间打开各空间库校验成员表 */
  async list(globalDb: Db, userId: number): Promise<WorkspaceSummary[]> {
    const all = await this.workspaces.listAll(globalDb)
    const result: WorkspaceSummary[] = []

    for (const workspace of all) {
      if (workspace.type === WorkspaceType.Personal) {
        if (workspace.ownerId === userId) {
          result.push(toSummary(workspace, WorkspaceRole.Owner))
        }
        continue
      }

      const workspaceDb = await getWorkspaceDb(workspace.id)
      const member = await this.members.findMember(workspaceDb, userId)

      if (member) {
        result.push(toSummary(workspace, member.role))
      }
    }

    return result.sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === WorkspaceType.Personal ? -1 : 1
      }

      return a.createdAt.localeCompare(b.createdAt)
    })
  }

  async createTeam(globalDb: Db, user: AuthUser, name: string): Promise<WorkspaceSummary> {
    if (!user.canCreateTeamWorkspace && user.role !== UserRole.SuperAdmin) {
      throw new AppError('FORBIDDEN', '无权限创建团队工作空间')
    }

    const now = this.clock.now().toISOString()
    const workspace = await this.workspaces.create(globalDb, {
      id: this.createWorkspaceId(),
      type: WorkspaceType.Team,
      name,
      ownerId: user.id,
      createdAt: now,
    })

    try {
      const workspaceDb = await getWorkspaceDb(workspace.id)
      await this.members.addMember(workspaceDb, { userId: user.id, role: WorkspaceRole.Owner, joinedAt: now })
    } catch (error) {
      await this.workspaces.softDeleteById(globalDb, workspace.id, now).catch(() => undefined)
      throw error
    }

    return toSummary(workspace, WorkspaceRole.Owner)
  }

  async rename(globalDb: Db, workspaceId: string, role: WorkspaceRole, name: string): Promise<WorkspaceSummary> {
    const workspace = await this.workspaces.findById(globalDb, workspaceId)

    if (!workspace) {
      throw new AppError('NOT_FOUND', '工作空间不存在')
    }

    const canRename =
      workspace.type === WorkspaceType.Team
        ? role === WorkspaceRole.Owner || role === WorkspaceRole.Admin
        : role === WorkspaceRole.Owner

    if (!canRename) {
      throw new AppError('FORBIDDEN', '无权修改该工作空间')
    }

    const updated = await this.workspaces.updateName(globalDb, workspaceId, name)

    if (!updated) {
      throw new AppError('NOT_FOUND', '工作空间不存在')
    }

    return toSummary(updated, role)
  }
}
