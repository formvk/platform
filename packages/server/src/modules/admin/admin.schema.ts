import { integer, pgTable } from 'drizzle-orm/pg-core'

/** 首页概览统计，固定单行（id = 1），由迁移种入初始数据 */
export const appStats = pgTable('app_stats', {
  id: integer('id').primaryKey(),
  users: integer('users').notNull(),
  forms: integer('forms').notNull(),
  submissions: integer('submissions').notNull(),
})
