import { AppError, Inject, Injectable } from '@platform/hono'
import { WorkspaceRole } from '@platform/types'
import type { WorkspaceMember } from '@platform/types'
import type { Db } from 'server/db'
import type { Clock } from 'server/lib/clock'
import { ClockSymbol } from 'server/lib/clock'
import { AuthRepository } from 'server/modules/auth/auth.repository'

import type { MemberRecord } from './members.repository'
import { MembersRepository } from './members.repository'

const ROLE_ORDER: Record<WorkspaceRole, number> = {
  [WorkspaceRole.Owner]: 1,
  [WorkspaceRole.Admin]: 2,
  [WorkspaceRole.Member]: 3,
}

function assertCanManage(role: WorkspaceRole): void {
  if (role !== WorkspaceRole.Owner && role !== WorkspaceRole.Admin) {
    throw new AppError('FORBIDDEN', '仅所有者或管理员可以管理成员')
  }
}

function toMember(record: MemberRecord, email: string): WorkspaceMember {
  return { userId: record.userId, email, role: record.role, joinedAt: record.joinedAt }
}

/** 工作空间成员业务：列表、添加、移除与退出 */
@Injectable()
export class MembersService {
  @Inject(MembersRepository)
  private readonly members!: MembersRepository

  @Inject(AuthRepository)
  private readonly users!: AuthRepository

  @Inject(ClockSymbol)
  private readonly clock!: Clock

  async list(globalDb: Db, workspaceDb: Db): Promise<WorkspaceMember[]> {
    const records = await this.members.listMembers(workspaceDb)
    const users = await this.users.findUsersByIds(
      globalDb,
      records.map(record => record.userId)
    )
    const emails = new Map(users.map(user => [user.id, user.email]))

    return records
      .map(record => toMember(record, emails.get(record.userId) ?? '未知用户'))
      .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.joinedAt.localeCompare(b.joinedAt))
  }

  async add(globalDb: Db, workspaceDb: Db, actorRole: WorkspaceRole, email: string): Promise<WorkspaceMember> {
    assertCanManage(actorRole)

    const user = await this.users.findUserByEmail(globalDb, email)

    if (!user) {
      throw new AppError('NOT_FOUND', '用户不存在')
    }

    if (await this.members.findMember(workspaceDb, user.id)) {
      throw new AppError('CONFLICT', '该用户已是成员')
    }

    const record = await this.members.addMember(workspaceDb, {
      userId: user.id,
      role: WorkspaceRole.Member,
      joinedAt: this.clock.now().toISOString(),
    })

    return toMember(record, user.email)
  }

  async remove(
    workspaceDb: Db,
    actorRole: WorkspaceRole,
    actorId: number,
    targetUserId: number
  ): Promise<{ ok: boolean }> {
    assertCanManage(actorRole)
    const target = await this.members.findMember(workspaceDb, targetUserId)

    if (!target) {
      throw new AppError('NOT_FOUND', '成员不存在')
    }

    if (target.role === WorkspaceRole.Owner) {
      throw new AppError('FORBIDDEN', '不能移除工作空间所有者')
    }

    if (targetUserId === actorId) {
      throw new AppError('INVALID_INPUT', '请使用退出空间功能')
    }

    await this.members.removeMember(workspaceDb, targetUserId, this.clock.now().toISOString())
    return { ok: true }
  }

  async leave(workspaceDb: Db, actorId: number, actorRole: WorkspaceRole): Promise<{ ok: boolean }> {
    if (actorRole === WorkspaceRole.Owner) {
      throw new AppError('INVALID_INPUT', '所有者需先转让所有权后再退出')
    }

    await this.members.removeMember(workspaceDb, actorId, this.clock.now().toISOString())
    return { ok: true }
  }
}
