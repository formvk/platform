import { Injectable } from '@platform/hono'
import { eq } from 'drizzle-orm'
import type { Db } from 'server/db'

import { appStats } from './stats.schema'

export interface WorkspaceStats {
  users: number
  forms: number
  submissions: number
}

/** 工作空间统计仓储：读取当前工作空间库的 app_stats */
@Injectable()
export class StatsRepository {
  async getSummary(db: Db): Promise<WorkspaceStats> {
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
  }
}
