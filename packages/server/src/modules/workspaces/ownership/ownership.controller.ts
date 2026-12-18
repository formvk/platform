import { Body, Controller, Inject, Put, Use } from '@platform/hono'
import type { AppContext } from 'server/shared/context'

import { authMiddleware } from '../../auth/auth.middleware'
import { userIdBodyDto } from '../members/members.dto'
import { assertTeamWorkspace, workspaceMiddleware } from '../workspace/workspace.middleware'
import { OwnershipService } from './ownership.service'

/** 工作空间所有权接口：转让当前工作空间的所有权 */
@Controller('workspaces')
export class OwnershipController {
  @Inject(OwnershipService)
  private readonly service!: OwnershipService

  @Put('ownership')
  @Use(authMiddleware, workspaceMiddleware)
  @Body(userIdBodyDto)
  transfer(input: { userId: number }, context: AppContext) {
    assertTeamWorkspace(context)
    return this.service.transfer(
      context.get('globalDb'),
      context.get('db'),
      context.get('workspaceId'),
      context.get('user').id,
      input.userId
    )
  }
}
