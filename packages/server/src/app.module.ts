import { Module } from '@platform/hono'
import { ClockSymbol, systemClock } from 'server/lib/clock'
import { SessionTokenSymbol, WorkspaceIdSymbol, createSessionToken, createWorkspaceId } from 'server/lib/token'

import { AdminModule } from './modules/admin/admin.module'
import { AuthModule } from './modules/auth/auth.module'
import { HealthModule } from './modules/health/health.module'
import { StatsModule } from './modules/stats/stats.module'
import { WorkspacesModule } from './modules/workspaces/workspaces.module'

/**
 * 根模块：注册全局值依赖，并显式引入各业务模块。
 * imports 决定模块图范围：只有从根模块可达的模块，其 providers / controllers / values 才会被收集和挂载。
 */
@Module({
  imports: [AdminModule, AuthModule, HealthModule, StatsModule, WorkspacesModule],
  values: [
    { token: ClockSymbol, value: systemClock },
    { token: SessionTokenSymbol, value: createSessionToken },
    { token: WorkspaceIdSymbol, value: createWorkspaceId },
  ],
})
export class AppModule {}
