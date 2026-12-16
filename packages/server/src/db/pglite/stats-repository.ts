import type { PGlite } from '@electric-sql/pglite'
import type { AdminSummary } from '@platform/types'
import { eq } from 'drizzle-orm'

import type { StatsRepository } from '../../ports/stats-repository'
import { createPgliteOrm } from './orm'
import { appStats } from './schema'

export function createPgliteStatsRepository(client: PGlite): StatsRepository {
  const orm = createPgliteOrm(client)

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
