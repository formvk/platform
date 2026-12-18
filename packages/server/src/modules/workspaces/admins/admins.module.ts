import { Module } from '@platform/hono'

import { AdminsController } from './admins.controller'
import { AdminsService } from './admins.service'

@Module({
  providers: [AdminsService],
  controllers: [AdminsController],
})
export class AdminsModule {}
