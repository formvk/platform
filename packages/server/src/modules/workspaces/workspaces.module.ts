import { Module } from '@platform/hono'

import { AdminsModule } from './admins/admins.module'
import { MembersModule } from './members/members.module'
import { OwnershipModule } from './ownership/ownership.module'
import { WorkspaceModule } from './workspace/workspace.module'

/** 工作空间域聚合模块：基础 / 成员 / 管理员 / 所有权各自独立子模块 */
@Module({
  imports: [WorkspaceModule, MembersModule, AdminsModule, OwnershipModule],
})
export class WorkspacesModule {}
