import { Inject, Injectable } from '@platform/hono'
import type { Db } from 'server/db'

import { AdminRepository } from './admin.repository'

/** 配置后台业务逻辑：只依赖仓储，Db 按请求显式传入 */
@Injectable()
export class AdminService {
  @Inject(AdminRepository)
  private readonly repository!: AdminRepository

  getSummary(db: Db) {
    return this.repository.getSummary(db)
  }
}
