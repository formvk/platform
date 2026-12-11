import type { AdminSummary } from '@platform/types'

import type { SqlDatabase } from '../ports/sql-database'
import type { StatsRepository } from '../ports/stats-repository'

interface StatsRow {
  users: number
  forms: number
  submissions: number
}

export function createStatsRepository(db: SqlDatabase): StatsRepository {
  return {
    async getSummary(): Promise<AdminSummary> {
      const row = await db.get<StatsRow>('SELECT users, forms, submissions FROM app_stats WHERE id = 1')

      if (!row) {
        throw new Error('统计数据尚未初始化')
      }

      return {
        users: row.users,
        forms: row.forms,
        submissions: row.submissions,
      }
    },
  }
}
