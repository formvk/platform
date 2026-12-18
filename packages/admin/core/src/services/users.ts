import { request } from './request'
import type { AdminUserListResult, AdminUserResult, UpdatePermissionParams } from './types'

/** 配置后台全局用户权限接口 */
export class UsersService {
  /** GET /admin/global/users */
  readonly list = request.createGet<AdminUserListResult>('/admin/global/users')

  /** PATCH /admin/global/users/:id/permission */
  readonly updatePermission = request.createPatch<AdminUserResult, UpdatePermissionParams>(
    '/admin/global/users/:id/permission'
  )
}

export const usersService = new UsersService()
