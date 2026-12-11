import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { Module } from '@nestjs/common'
import { createGetAdminSummary, createNodeSqlDatabase, createStatsRepository, migrate } from '@platform/server'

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

        const db = createNodeSqlDatabase(filename)
        await migrate(db)

        return createGetAdminSummary(createStatsRepository(db))
      },
    },
  ],
})
export class AdminModule {}
