import { Body, Controller, Delete, Inject, Param, Post, Use } from '@platform/hono'
import type { AppContext } from 'server/shared/context'

import { authMiddleware } from '../../auth/auth.middleware'
import { userIdBodyDto, userIdParamDto } from '../members/members.dto'
import { assertTeamWorkspace, workspaceMiddleware } from '../workspace/workspace.middleware'
import { AdminsService } from './admins.service'

/** 工作空间管理员接口：任命 / 取消当前工作空间的管理员 */
@Controller('workspaces')
export class AdminsController {
  @Inject(AdminsService)
  private readonly service!: AdminsService

  @Post('admins')
  @Use(authMiddleware, workspaceMiddleware)
  @Body(userIdBodyDto)
  promote(input: { userId: number }, context: AppContext) {
    assertTeamWorkspace(context)
    return this.service.promote(
      context.get('globalDb'),
      context.get('db'),
      context.get('user').id,
      context.get('workspaceRole'),
      input.userId
    )
  }

  @Delete('admins/:userId')
  @Use(authMiddleware, workspaceMiddleware)
  @Param(userIdParamDto)
  demote(param: { userId: number }, context: AppContext) {
    assertTeamWorkspace(context)
    return this.service.demote(
      context.get('globalDb'),
      context.get('db'),
      context.get('user').id,
      context.get('workspaceRole'),
      param.userId
    )
  }
}
