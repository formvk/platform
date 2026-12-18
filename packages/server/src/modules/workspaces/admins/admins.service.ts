import { AppError, Inject, Injectable } from '@platform/hono'
import { WorkspaceRole } from '@platform/types'
import type { WorkspaceMember } from '@platform/types'
import type { Db } from 'server/db'
import { AuthRepository } from 'server/modules/auth/auth.repository'

import { MembersRepository } from '../members/members.repository'

function assertCanManage(role: WorkspaceRole): void {
  if (role !== WorkspaceRole.Owner && role !== WorkspaceRole.Admin) {
    throw new AppError('FORBIDDEN', '仅所有者或管理员可以管理管理员')
  }
}

/** 工作空间管理员业务：任命与取消管理员 */
@Injectable()
export class AdminsService {
  @Inject(MembersRepository)
  private readonly members!: MembersRepository

  @Inject(AuthRepository)
  private readonly users!: AuthRepository

  async promote(
    globalDb: Db,
    workspaceDb: Db,
    actorId: number,
    actorRole: WorkspaceRole,
    targetUserId: number
  ): Promise<WorkspaceMember> {
    assertCanManage(actorRole)
    this.assertTarget(actorId, targetUserId)

    const target = await this.members.findMember(workspaceDb, targetUserId)

    if (!target) {
      throw new AppError('NOT_FOUND', '成员不存在')
    }

    if (target.role === WorkspaceRole.Owner) {
      throw new AppError('FORBIDDEN', '不能修改所有者')
    }

    if (target.role === WorkspaceRole.Admin) {
      throw new AppError('CONFLICT', '该成员已是管理员')
    }

    await this.members.updateRole(workspaceDb, targetUserId, WorkspaceRole.Admin)
    const user = await this.users.findUserById(globalDb, targetUserId)

    return {
      userId: target.userId,
      email: user?.email ?? '未知用户',
      role: WorkspaceRole.Admin,
      joinedAt: target.joinedAt,
    }
  }

  async demote(
    globalDb: Db,
    workspaceDb: Db,
    actorId: number,
    actorRole: WorkspaceRole,
    targetUserId: number
  ): Promise<WorkspaceMember> {
    assertCanManage(actorRole)
    this.assertTarget(actorId, targetUserId)

    const target = await this.members.findMember(workspaceDb, targetUserId)

    if (!target) {
      throw new AppError('NOT_FOUND', '成员不存在')
    }

    if (target.role === WorkspaceRole.Owner) {
      throw new AppError('FORBIDDEN', '不能修改所有者')
    }

    if (target.role !== WorkspaceRole.Admin) {
      throw new AppError('INVALID_INPUT', '该成员不是管理员')
    }

    await this.members.updateRole(workspaceDb, targetUserId, WorkspaceRole.Member)
    const user = await this.users.findUserById(globalDb, targetUserId)

    return {
      userId: target.userId,
      email: user?.email ?? '未知用户',
      role: WorkspaceRole.Member,
      joinedAt: target.joinedAt,
    }
  }

  private assertTarget(actorId: number, targetUserId: number): void {
    if (actorId === targetUserId) {
      throw new AppError('INVALID_INPUT', '不能修改自己的管理员身份')
    }
  }
}
