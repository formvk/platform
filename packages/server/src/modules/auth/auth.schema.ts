import { index, integer, pgTable, serial, text } from 'drizzle-orm/pg-core'

/** 账号表：邮箱唯一，密码只存 PBKDF2 摘要 */
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: text('created_at').notNull(),
})

/** 会话表：token 唯一，expires_at 为 ISO 字符串，可直接与当前时间按字典序比较 */
export const sessions = pgTable(
  'sessions',
  {
    token: text('token').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: text('created_at').notNull(),
    expiresAt: text('expires_at').notNull(),
  },
  table => [index('sessions_user_id_index').on(table.userId), index('sessions_expires_at_index').on(table.expiresAt)]
)
