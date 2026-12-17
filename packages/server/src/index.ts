export { AppError, Container } from '@platform/hono'
export type { AppErrorCode, OnModuleDestroy, OnModuleInit } from '@platform/hono'

export { createServerApp } from './app'
export {
  closeDb,
  createDb,
  DEFAULT_DATA_SOURCE_ID,
  getDataSource,
  getDb,
  isValidDataSourceId,
  setDataSource,
  setDataSourceInitializer,
  setDb,
} from './db'
export type { DataSourceInitializer, Db } from './db'
