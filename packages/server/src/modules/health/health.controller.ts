import { Controller, Get, Inject } from 'server/decorators'

import { HealthService } from './health.service'

/** HTTP 适配层：只返回业务数据，信封由挂载层统一包装 */
@Controller('hello')
export class HealthController {
  @Inject(HealthService)
  private readonly service!: HealthService

  @Get()
  hello() {
    return this.service.getGreeting()
  }
}
