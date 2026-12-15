import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { Module } from '@nestjs/common'
import { runMigrations, sqliteMigrations } from '@platform/server'
import { createNodeSqliteDatabase } from '@platform/server/node'

import { SQL_DATABASE } from './database.tokens'

/** 全局唯一的 SQLite 连接，Admin 与 Auth 模块共用，避免重复打开数据库与迁移 */
@Module({
  providers: [
    {
      provide: SQL_DATABASE,
      useFactory: async () => {
        const filename = join(process.cwd(), 'data', 'platform.sqlite')
        mkdirSync(dirname(filename), { recursive: true })

        const database = createNodeSqliteDatabase(filename)
        await runMigrations(database, sqliteMigrations)
        return database
      },
    },
  ],
  exports: [SQL_DATABASE],
})
export class DatabaseModule {}
