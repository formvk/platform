import { Module } from 'server/decorators'

import { AdminController } from './admin.controller'
import { AdminRepository } from './admin.repository'
import { AdminService } from './admin.service'

/** 配置后台模块：集中声明 provider 与 controller，路由由 @Controller / @Get 装饰器声明 */
@Module({
  providers: [AdminRepository, AdminService],
  controllers: [AdminController],
})
export class AdminModule {}
