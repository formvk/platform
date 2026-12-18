import { AppError, Inject, Injectable } from '@platform/hono'
import { WorkspaceRole } from '@platform/types'
import type { Db } from 'server/db'

import { MembersRepository } from '../members/members.repository'
import { WorkspaceRepository } from '../workspace/workspace.repository'

/** 工作空间所有权转让：owner 指定任意成员为新 owner，原 owner 变为 admin */
@Injectable()
export class OwnershipService {
  @Inject(MembersRepository)
  private readonly members!: MembersRepository

  @Inject(WorkspaceRepository)
  private readonly workspaces!: WorkspaceRepository

  async transfer(globalDb: Db, workspaceDb: Db, workspaceId: string, actorId: number, targetUserId: number) {
    const actor = await this.members.findMember(workspaceDb, actorId)

    if (!actor || actor.role !== WorkspaceRole.Owner) {
      throw new AppError('FORBIDDEN', '仅所有者可以转让所有权')
    }

    if (actorId === targetUserId) {
      throw new AppError('INVALID_INPUT', '不能转让给自己')
    }

    const target = await this.members.findMember(workspaceDb, targetUserId)

    if (!target) {
      throw new AppError('NOT_FOUND', '成员不存在')
    }

    await workspaceDb.transaction(async tx => {
      await this.members.updateRole(tx, actorId, WorkspaceRole.Admin)
      await this.members.updateRole(tx, targetUserId, WorkspaceRole.Owner)
    })

    try {
      await this.workspaces.updateOwner(globalDb, workspaceId, targetUserId)
    } catch (error) {
      // 全局元信息更新失败时把空间库角色改回去，避免两边所有者不一致
      await workspaceDb.transaction(async tx => {
        await this.members.updateRole(tx, actorId, WorkspaceRole.Owner)
        await this.members.updateRole(tx, targetUserId, target.role)
      })
      throw error
    }

    return { ok: true }
  }
}
