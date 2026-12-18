import type { UserRole } from '@platform/types'
import { boolean, index, integer, pgTable, serial, text } from 'drizzle-orm/pg-core'

/** 账号表（全局库）：邮箱唯一，密码只存 PBKDF2 摘要；角色与创建团队空间权限随用户存全局库 */
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  username: text('username').notNull().default(''),
  avatar: text('avatar').notNull().default(''),
  passwordHash: text('password_hash').notNull(),
  // 默认值 1 对应 UserRole.User；schema 只做类型引用，避免 drizzle-kit 加载运行时枚举
  role: integer('role').$type<UserRole>().notNull().default(1),
  canCreateTeamWorkspace: boolean('can_create_team_workspace').notNull().default(false),
  createdAt: text('created_at').notNull(),
  deletedAt: text('deleted_at'),
})

/** 会话表（全局库）：token 唯一，expires_at 为 ISO 字符串，可直接与当前时间按字典序比较 */
export const sessions = pgTable(
  'sessions',
  {
    token: text('token').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: text('created_at').notNull(),
    expiresAt: text('expires_at').notNull(),
    deletedAt: text('deleted_at'),
  },
  table => [index('sessions_user_id_index').on(table.userId), index('sessions_expires_at_index').on(table.expiresAt)]
)
