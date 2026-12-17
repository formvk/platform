import { Injectable } from '@platform/hono'
import type { AdminSummary } from '@platform/types'
import { eq } from 'drizzle-orm'
import type { Db } from 'server/db'

import { appStats } from './admin.schema'

/** 配置后台仓储：唯一接触 Drizzle 查询的地方；Db 由调用方按请求显式传入 */
@Injectable()
export class AdminRepository {
  /** 概览数据固定取 id = 1 的那一行，由迁移种入 */
  async getSummary(db: Db): Promise<AdminSummary> {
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
