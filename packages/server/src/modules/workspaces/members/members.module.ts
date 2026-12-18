import { Module } from '@platform/hono'

import { MembersController } from './members.controller'
import { MembersRepository } from './members.repository'
import { MembersService } from './members.service'

@Module({
  providers: [MembersRepository, MembersService],
  controllers: [MembersController],
})
export class MembersModule {}
