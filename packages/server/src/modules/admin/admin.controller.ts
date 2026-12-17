import { Controller, Get, Inject } from 'server/decorators'

import { AdminService } from './admin.service'

/** HTTP 适配层：只返回业务数据，信封由挂载层统一包装 */
@Controller('admin')
export class AdminController {
  @Inject(AdminService)
  private readonly service!: AdminService

  @Get('stats')
  stats() {
    return this.service.getSummary()
  }
}
