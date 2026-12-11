import { integer, sqliteTable } from 'drizzle-orm/sqlite-core'

export const appStats = sqliteTable('app_stats', {
  id: integer('id').primaryKey(),
  users: integer('users').notNull(),
  forms: integer('forms').notNull(),
  submissions: integer('submissions').notNull(),
})
