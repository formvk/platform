import { Body, Controller, Get, Inject, Patch, Post, Use } from '@platform/hono'
import type { AppContext } from 'server/shared/context'

import { authMiddleware } from '../../auth/auth.middleware'
import type { CreateWorkspaceInput, RenameWorkspaceInput } from './workspace.dto'
import { createWorkspaceDto, renameWorkspaceDto } from './workspace.dto'
import { workspaceMiddleware } from './workspace.middleware'
import { WorkspaceService } from './workspace.service'

/** 工作空间基础接口：列表、创建团队空间、当前工作空间改名 */
@Controller('workspaces')
export class WorkspaceController {
  @Inject(WorkspaceService)
  private readonly service!: WorkspaceService

  @Get()
  @Use(authMiddleware)
  async list(context: AppContext) {
    return { workspaces: await this.service.list(context.get('globalDb'), context.get('user').id) }
  }

  @Post()
  @Use(authMiddleware)
  @Body(createWorkspaceDto)
  create(input: CreateWorkspaceInput, context: AppContext) {
    return this.service.createTeam(context.get('globalDb'), context.get('user'), input.name)
  }

  @Patch('current')
  @Use(authMiddleware, workspaceMiddleware)
  @Body(renameWorkspaceDto)
  rename(input: RenameWorkspaceInput, context: AppContext) {
    return this.service.rename(
      context.get('globalDb'),
      context.get('workspaceId'),
      context.get('workspaceRole'),
      input.name
    )
  }
}
