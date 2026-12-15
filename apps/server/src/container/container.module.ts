import { Module } from '@nestjs/common'
import {
  createGetAdminSummary,
  createGetCurrentUser,
  createLoginUser,
  createLogoutUser,
  createRegisterUser,
  createSessionToken,
  createSqliteSessionRepository,
  createSqliteStatsRepository,
  createSqliteUserRepository,
  systemClock,
  type SqlDatabase,
} from '@platform/server'

import { AdminController } from '../admin/admin.controller'
import { GET_ADMIN_SUMMARY } from '../admin/admin.tokens'
import { AppController } from '../app.controller'
import { AuthController } from '../auth/auth.controller'
import { AUTH_USECASES, type AuthUsecases } from '../auth/auth.tokens'
import { BridgeSqlDatabase } from './bridge-database'
import { BridgeController } from './bridge.controller'

/**
 * 浏览器内运行时（WebContainer）的 Nest 根模块：控制器与线上完全一致，
 * 只把数据库换成桥接宿主 OPFS 的实现，因此容器里不需要 SQLite 驱动。
 */
@Module({
  controllers: [AppController, AuthController, AdminController, BridgeController],
  providers: [
    BridgeSqlDatabase,
    {
      provide: AUTH_USECASES,
      inject: [BridgeSqlDatabase],
      useFactory: (database: SqlDatabase): AuthUsecases => {
        const users = createSqliteUserRepository(database)
        const sessions = createSqliteSessionRepository(database)
        const sessionDeps = { users, sessions, clock: systemClock, createToken: createSessionToken }

        return {
          register: createRegisterUser(sessionDeps),
          login: createLoginUser(sessionDeps),
          getCurrentUser: createGetCurrentUser({ users, sessions, clock: systemClock }),
          logout: createLogoutUser(sessions),
        }
      },
    },
    {
      provide: GET_ADMIN_SUMMARY,
      inject: [BridgeSqlDatabase],
      useFactory: (database: SqlDatabase) => createGetAdminSummary(createSqliteStatsRepository(database)),
    },
  ],
})
export class ContainerModule {}
