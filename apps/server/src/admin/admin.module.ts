import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { Module } from '@nestjs/common'
import {
  createGetAdminSummary,
  createNodeSqliteDatabase,
  createSqliteStatsRepository,
  runMigrations,
  sqliteMigrations,
} from '@platform/server'

import { AdminController } from './admin.controller'
import { GET_ADMIN_SUMMARY } from './admin.tokens'

@Module({
  controllers: [AdminController],
  providers: [
    {
      provide: GET_ADMIN_SUMMARY,
      useFactory: async () => {
        const filename = join(process.cwd(), 'data', 'platform.sqlite')
        mkdirSync(dirname(filename), { recursive: true })

        const db = createNodeSqliteDatabase(filename)
        await runMigrations(db, sqliteMigrations)

        return createGetAdminSummary(createSqliteStatsRepository(db))
      },
    },
  ],
})
export class AdminModule {}
