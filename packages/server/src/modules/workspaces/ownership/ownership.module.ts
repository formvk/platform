import { Module } from '@platform/hono'

import { OwnershipController } from './ownership.controller'
import { OwnershipService } from './ownership.service'

@Module({
  providers: [OwnershipService],
  controllers: [OwnershipController],
})
export class OwnershipModule {}
