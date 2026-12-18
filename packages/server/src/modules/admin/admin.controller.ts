import { Controller, Get, Inject, Use } from '@platform/hono'
import type { AppContext } from 'server/shared/context'

import { authMiddleware } from '../auth/auth.middleware'
import { AdminService } from './admin.service'

/** HTTP 适配层：只返回业务数据，信封由挂载层统一包装 */
@Controller('admin')
export class AdminController {
  @Inject(AdminService)
  private readonly service!: AdminService

  @Get('stats')
  @Use(authMiddleware)
  stats(context: AppContext) {
    return this.service.getSummary(context.get('db'))
  }
}
