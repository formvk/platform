import { Controller, Get, Inject, Use } from '@platform/hono'
import type { AppContext } from 'server/shared/context'

import { authMiddleware } from '../auth/auth.middleware'
import { workspaceMiddleware } from '../workspaces/workspace/workspace.middleware'
import { StatsService } from './stats.service'

/** 工作空间业务接口示例：读取当前工作空间（x-workspace-id 或默认个人空间）库内数据 */
@Controller('stats')
export class StatsController {
  @Inject(StatsService)
  private readonly service!: StatsService

  @Get()
  @Use(authMiddleware, workspaceMiddleware)
  stats(context: AppContext) {
    return this.service.getSummary(context.get('db'))
  }
}
