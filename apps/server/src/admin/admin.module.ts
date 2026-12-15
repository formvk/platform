import { Module } from '@nestjs/common'
import { createGetAdminSummary, createSqliteStatsRepository, type SqlDatabase } from '@platform/server'

import { DatabaseModule } from '../database/database.module'
import { SQL_DATABASE } from '../database/database.tokens'
import { AdminController } from './admin.controller'
import { GET_ADMIN_SUMMARY } from './admin.tokens'

@Module({
  imports: [DatabaseModule],
  controllers: [AdminController],
  providers: [
    {
      provide: GET_ADMIN_SUMMARY,
      inject: [SQL_DATABASE],
      useFactory: (database: SqlDatabase) => createGetAdminSummary(createSqliteStatsRepository(database)),
    },
  ],
})
export class AdminModule {}
