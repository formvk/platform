import { Module } from 'server/decorators'
import { ClockSymbol, systemClock } from 'server/lib/clock'
import { SessionTokenSymbol, createSessionToken } from 'server/lib/token'

import { AdminModule } from './modules/admin/admin.module'
import { AuthModule } from './modules/auth/auth.module'
import { HealthModule } from './modules/health/health.module'

/**
 * 根模块：注册全局值依赖，并显式引入各业务模块。
 * imports 只用于触发模块文件执行（@Injectable / @Module 在 import 时生效）。
 */
@Module({
  imports: [AdminModule, AuthModule, HealthModule],
  values: [
    { token: ClockSymbol, value: systemClock },
    { token: SessionTokenSymbol, value: createSessionToken },
  ],
})
export class AppModule {}
