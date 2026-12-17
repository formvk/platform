import { Module } from 'server/decorators'

import { HealthController } from './health.controller'
import { HealthService } from './health.service'

/** 健康检查模块：集中声明 provider 与 controller，路由由 @Controller / @Get 装饰器声明 */
@Module({
  providers: [HealthService],
  controllers: [HealthController],
})
export class HealthModule {}
