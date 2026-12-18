import { Injectable } from '@platform/hono'
import { WorkspaceType } from '@platform/types'
import type { AdminSummary, AdminUser } from '@platform/types'
import { and, asc, count, eq, isNull } from 'drizzle-orm'
import type { Db } from 'server/db'
import { users } from 'server/modules/auth/auth.schema'
import { workspaces } from 'server/modules/workspaces/workspace/workspace.schema'

const adminUserColumns = {
  id: users.id,
  email: users.email,
  username: users.username,
  role: users.role,
  canCreateTeamWorkspace: users.canCreateTeamWorkspace,
  createdAt: users.createdAt,
}

/** 配置后台全局管理仓储：只操作全局库（用户、会话与工作空间元信息） */
@Injectable()
export class AdminRepository {
  async getSummary(db: Db): Promise<AdminSummary> {
    const [userRow] = await db.select({ total: count() }).from(users).where(isNull(users.deletedAt))
    const [personalRow] = await db
      .select({ total: count() })
      .from(workspaces)
      .where(and(eq(workspaces.type, WorkspaceType.Personal), isNull(workspaces.deletedAt)))
    const [teamRow] = await db
      .select({ total: count() })
      .from(workspaces)
      .where(and(eq(workspaces.type, WorkspaceType.Team), isNull(workspaces.deletedAt)))

    return {
      users: userRow?.total ?? 0,
      personalWorkspaces: personalRow?.total ?? 0,
      teamWorkspaces: teamRow?.total ?? 0,
    }
  }

  async listUsers(db: Db): Promise<AdminUser[]> {
    return db.select(adminUserColumns).from(users).where(isNull(users.deletedAt)).orderBy(asc(users.id))
  }

  async findUserById(db: Db, id: number): Promise<AdminUser | undefined> {
    const [row] = await db
      .select(adminUserColumns)
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
    return row
  }

  async updatePermission(db: Db, id: number, canCreateTeamWorkspace: boolean): Promise<AdminUser | undefined> {
    const [row] = await db
      .update(users)
      .set({ canCreateTeamWorkspace })
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .returning(adminUserColumns)

    return row
  }
}
