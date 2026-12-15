import { Module } from '@nestjs/common'
import {
  createGetCurrentUser,
  createLoginUser,
  createLogoutUser,
  createRegisterUser,
  createSessionToken,
  createSqliteSessionRepository,
  createSqliteUserRepository,
  systemClock,
  type SqlDatabase,
} from '@platform/server'

import { DatabaseModule } from '../database/database.module'
import { SQL_DATABASE } from '../database/database.tokens'
import { AuthController } from './auth.controller'
import { AUTH_USECASES, type AuthUsecases } from './auth.tokens'

@Module({
  imports: [DatabaseModule],
  controllers: [AuthController],
  providers: [
    {
      provide: AUTH_USECASES,
      inject: [SQL_DATABASE],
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
  ],
})
export class AuthModule {}
