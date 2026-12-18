import { AppError, Inject, Injectable } from '@platform/hono'
import type { Db } from 'server/db'

import { AdminRepository } from './admin.repository'

/** 配置后台全局管理业务逻辑：只依赖仓储，全局库 Db 按请求显式传入 */
@Injectable()
export class AdminService {
  @Inject(AdminRepository)
  private readonly repository!: AdminRepository

  getStats(db: Db) {
    return this.repository.getSummary(db)
  }

  listUsers(db: Db) {
    return this.repository.listUsers(db)
  }

  async updatePermission(db: Db, userId: number, canCreateTeamWorkspace: boolean) {
    const user = await this.repository.updatePermission(db, userId, canCreateTeamWorkspace)

    if (!user) {
      throw new AppError('NOT_FOUND', '用户不存在')
    }

    return user
  }
}
