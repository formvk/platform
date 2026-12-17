import type { AdminSummary } from '@platform/types'
import { eq } from 'drizzle-orm'
import type { Db } from 'server/db'
import { getDb } from 'server/db'
import { Injectable } from 'server/decorators'

import { appStats } from './admin.schema'

/** 配置后台仓储：唯一接触 Drizzle 查询的地方 */
@Injectable()
export class AdminRepository {
  private readonly db: Db

  constructor(db: Db = getDb()) {
    this.db = db
  }

  /** 概览数据固定取 id = 1 的那一行，由迁移种入 */
  async getSummary(): Promise<AdminSummary> {
    const [row] = await this.db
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
