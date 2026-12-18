import { Module } from '@platform/hono'

import { WorkspaceController } from './workspace.controller'
import { WorkspaceRepository } from './workspace.repository'
import { WorkspaceService } from './workspace.service'

@Module({
  providers: [WorkspaceRepository, WorkspaceService],
  controllers: [WorkspaceController],
})
export class WorkspaceModule {}
