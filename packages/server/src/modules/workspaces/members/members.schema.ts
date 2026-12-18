import type { WorkspaceRole } from '@platform/types'
import { integer, pgTable, text } from 'drizzle-orm/pg-core'

/** 工作空间成员（空间库）：role 为空间内角色，userId 关联全局用户表 */
export const workspaceMembers = pgTable('workspace_members', {
  userId: integer('user_id').primaryKey(),
  role: integer('role').$type<WorkspaceRole>().notNull(),
  joinedAt: text('joined_at').notNull(),
  deletedAt: text('deleted_at'),
})
