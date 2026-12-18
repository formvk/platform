import type { WorkspaceType } from '@platform/types'
import { index, integer, pgTable, text } from 'drizzle-orm/pg-core'

import { users } from '../../auth/auth.schema'

/** 工作空间元信息（全局库）：业务数据按 workspace.id 拆到独立空间库 */
export const workspaces = pgTable(
  'workspaces',
  {
    id: text('id').primaryKey(),
    type: integer('type').$type<WorkspaceType>().notNull(),
    name: text('name').notNull(),
    ownerId: integer('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: text('created_at').notNull(),
    deletedAt: text('deleted_at'),
  },
  table => [index('workspaces_owner_id_index').on(table.ownerId), index('workspaces_type_index').on(table.type)]
)
