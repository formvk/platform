import type { AdminSummary } from '@platform/types'

import type { AdminRepository } from './admin.repository'

/** 配置后台业务逻辑：只依赖仓储接口 */
export class AdminService {
  private readonly repository: AdminRepository

  constructor(repository: AdminRepository) {
    this.repository = repository
  }

  getSummary(): Promise<AdminSummary> {
    return this.repository.getSummary()
  }
}
