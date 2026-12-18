import { integer, pgTable } from 'drizzle-orm/pg-core'

/** 工作空间业务示例表：每个工作空间库独立，固定单行（id = 1），由空间库迁移种入初始数据 */
export const appStats = pgTable('app_stats', {
  id: integer('id').primaryKey(),
  users: integer('users').notNull(),
  forms: integer('forms').notNull(),
  submissions: integer('submissions').notNull(),
})
