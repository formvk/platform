import type { AdminSummary } from '@platform/types'
import { eq } from 'drizzle-orm'

import type { SqlDatabase } from '../../ports/sql-database'
import type { StatsRepository } from '../../ports/stats-repository'
import { createSqliteOrm } from './orm'
import { appStats } from './schema'

export function createSqliteStatsRepository(db: SqlDatabase): StatsRepository {
  const orm = createSqliteOrm(db)

  return {
    async getSummary(): Promise<AdminSummary> {
      const [row] = await orm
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
