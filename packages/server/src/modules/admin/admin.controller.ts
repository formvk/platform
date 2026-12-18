import { Body, Controller, Get, Inject, Param, Patch, Use } from '@platform/hono'
import type { AppContext } from 'server/shared/context'

import { authMiddleware } from '../auth/auth.middleware'
import type { PermissionInput } from './admin.dto'
import { permissionDto, userIdParamDto } from './admin.dto'
import { superAdminMiddleware } from './admin.middleware'
import { AdminService } from './admin.service'

/** 配置后台全局管理接口：仅超级管理员可访问，统一操作全局库 */
@Controller('admin/global')
@Use(authMiddleware, superAdminMiddleware)
export class AdminController {
  @Inject(AdminService)
  private readonly service!: AdminService

  @Get('stats')
  stats(context: AppContext) {
    return this.service.getStats(context.get('globalDb'))
  }

  @Get('users')
  async users(context: AppContext) {
    return { users: await this.service.listUsers(context.get('globalDb')) }
  }

  @Patch('users/:id/permission')
  @Param(userIdParamDto)
  @Body(permissionDto)
  updatePermission(param: { id: number }, input: PermissionInput, context: AppContext) {
    return this.service.updatePermission(context.get('globalDb'), param.id, input.canCreateTeamWorkspace)
  }
}
