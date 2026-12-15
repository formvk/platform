import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const appStats = sqliteTable('app_stats', {
  id: integer('id').primaryKey(),
  users: integer('users').notNull(),
  forms: integer('forms').notNull(),
  submissions: integer('submissions').notNull(),
})

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: text('created_at').notNull(),
})

export const sessions = sqliteTable('sessions', {
  token: text('token').primaryKey(),
  userId: integer('user_id').notNull(),
  createdAt: text('created_at').notNull(),
  expiresAt: text('expires_at').notNull(),
})
