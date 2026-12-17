import { Inject, Injectable } from '@platform/hono'

import { AdminRepository } from './admin.repository'

/** 配置后台业务逻辑：只依赖仓储 */
@Injectable()
export class AdminService {
  @Inject(AdminRepository)
  private readonly repository!: AdminRepository

  getSummary() {
    return this.repository.getSummary()
  }
}
