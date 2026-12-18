import { Module } from '@platform/hono'

import { StatsController } from './stats.controller'
import { StatsRepository } from './stats.repository'
import { StatsService } from './stats.service'

@Module({
  providers: [StatsRepository, StatsService],
  controllers: [StatsController],
})
export class StatsModule {}
