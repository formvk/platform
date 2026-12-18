import { Module } from '@platform/hono'

import { AdminController } from './admin.controller'
import { AdminRepository } from './admin.repository'
import { AdminService } from './admin.service'

/** 配置后台全局管理模块 */
@Module({
  providers: [AdminRepository, AdminService],
  controllers: [AdminController],
})
export class AdminModule {}
