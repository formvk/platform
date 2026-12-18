import { Inject, Injectable } from '@platform/hono'
import type { Db } from 'server/db'

import { StatsRepository } from './stats.repository'

/** 工作空间业务示例：统计只读当前工作空间库 */
@Injectable()
export class StatsService {
  @Inject(StatsRepository)
  private readonly repository!: StatsRepository

  getSummary(db: Db) {
    return this.repository.getSummary(db)
  }
}
