import { integer, pgTable, serial, text } from 'drizzle-orm/pg-core'

export const appStats = pgTable('app_stats', {
  id: integer('id').primaryKey(),
  users: integer('users').notNull(),
  forms: integer('forms').notNull(),
  submissions: integer('submissions').notNull(),
})

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: text('created_at').notNull(),
})

export const sessions = pgTable('sessions', {
  token: text('token').primaryKey(),
  userId: integer('user_id').notNull(),
  createdAt: text('created_at').notNull(),
  expiresAt: text('expires_at').notNull(),
})
