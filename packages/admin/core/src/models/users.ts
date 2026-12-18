import { TableModel } from '@formvk/models'
import { action } from '@formvk/reactive'
import type { AdminUser } from '@platform/types'

import { usersService } from '../services'

/** 全局用户权限列表：数据与加载态由 TableModel 统一维护，PC 表格与移动端卡片共用 */
export class UsersModel {
  readonly table = new TableModel<AdminUser>({
    search: async () => (await usersService.list()).users,
  })

  @action async togglePermission(user: AdminUser, canCreateTeamWorkspace: boolean): Promise<void> {
    await usersService.updatePermission({ id: user.id, canCreateTeamWorkspace })
    await this.table.onSearch()
  }
}
