import { Body, Controller, Delete, Get, Inject, Param, Post, Use } from '@platform/hono'
import type { AppContext } from 'server/shared/context'

import { authMiddleware } from '../../auth/auth.middleware'
import { assertTeamWorkspace, workspaceMiddleware } from '../workspace/workspace.middleware'
import type { AddMemberInput } from './members.dto'
import { addMemberDto, userIdParamDto } from './members.dto'
import { MembersService } from './members.service'

/** 工作空间成员接口：操作当前工作空间（x-workspace-id 或默认个人空间） */
@Controller('workspaces')
export class MembersController {
  @Inject(MembersService)
  private readonly service!: MembersService

  @Get('members')
  @Use(authMiddleware, workspaceMiddleware)
  async list(context: AppContext) {
    return { members: await this.service.list(context.get('globalDb'), context.get('db')) }
  }

  @Post('members')
  @Use(authMiddleware, workspaceMiddleware)
  @Body(addMemberDto)
  add(input: AddMemberInput, context: AppContext) {
    assertTeamWorkspace(context)
    return this.service.add(context.get('globalDb'), context.get('db'), context.get('workspaceRole'), input.email)
  }

  @Delete('members/:userId')
  @Use(authMiddleware, workspaceMiddleware)
  @Param(userIdParamDto)
  remove(param: { userId: number }, context: AppContext) {
    assertTeamWorkspace(context)
    return this.service.remove(context.get('db'), context.get('workspaceRole'), context.get('user').id, param.userId)
  }

  @Post('leave')
  @Use(authMiddleware, workspaceMiddleware)
  leave(context: AppContext) {
    assertTeamWorkspace(context)
    return this.service.leave(context.get('db'), context.get('user').id, context.get('workspaceRole'))
  }
}
