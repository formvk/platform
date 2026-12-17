import type { AdminSummary } from '@platform/types'
import { eq } from 'drizzle-orm'
import type { Db } from 'server/db'
import { getDb } from 'server/db'

import { appStats } from './admin.schema'

export interface AdminRepository {
  getSummary(): Promise<AdminSummary>
}

/** 概览数据固定取 id = 1 的那一行，由迁移种入 */
export function createAdminRepository(db: Db = getDb()): AdminRepository {
  return {
    async getSummary(): Promise<AdminSummary> {
      const [row] = await db
        .select({
          users: appStats.users,
          forms: appStats.forms,
          submissions: appStats.submissions,
        })
        .from(appStats)
        .where(eq(appStats.id, 1))

      if (!row) {
        throw new Error('统计数据尚未初始化')
      }

      return row
    },
  }
}
