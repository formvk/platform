import { Injectable } from '@platform/hono'
import type { WorkspaceRole } from '@platform/types'
import { and, eq, isNull } from 'drizzle-orm'
import type { DbExecutor } from 'server/db'

import { workspaceMembers } from './members.schema'

export interface MemberRecord {
  userId: number
  role: WorkspaceRole
  joinedAt: string
}

const memberColumns = {
  userId: workspaceMembers.userId,
  role: workspaceMembers.role,
  joinedAt: workspaceMembers.joinedAt,
}

/** 工作空间成员仓储（空间库），service 只看记录结构 */
@Injectable()
export class MembersRepository {
  async findMember(db: DbExecutor, userId: number): Promise<MemberRecord | undefined> {
    const [row] = await db
      .select(memberColumns)
      .from(workspaceMembers)
      .where(and(eq(workspaceMembers.userId, userId), isNull(workspaceMembers.deletedAt)))

    return row
  }

  async listMembers(db: DbExecutor): Promise<MemberRecord[]> {
    return db.select(memberColumns).from(workspaceMembers).where(isNull(workspaceMembers.deletedAt))
  }

  /** 添加成员；若该用户曾被移除则恢复原记录并更新角色与加入时间 */
  async addMember(db: DbExecutor, input: MemberRecord): Promise<MemberRecord> {
    const [row] = await db
      .insert(workspaceMembers)
      .values(input)
      .onConflictDoUpdate({
        target: workspaceMembers.userId,
        set: { role: input.role, joinedAt: input.joinedAt, deletedAt: null },
      })
      .returning(memberColumns)

    if (!row) {
      throw new Error('写入工作空间成员后未能读取记录')
    }

    return row
  }

  /** 标记移除成员，保留历史记录，后续可恢复 */
  async removeMember(db: DbExecutor, userId: number, deletedAt: string): Promise<void> {
    await db
      .update(workspaceMembers)
      .set({ deletedAt })
      .where(and(eq(workspaceMembers.userId, userId), isNull(workspaceMembers.deletedAt)))
  }

  async updateRole(db: DbExecutor, userId: number, role: WorkspaceRole): Promise<void> {
    await db
      .update(workspaceMembers)
      .set({ role })
      .where(and(eq(workspaceMembers.userId, userId), isNull(workspaceMembers.deletedAt)))
  }
}
