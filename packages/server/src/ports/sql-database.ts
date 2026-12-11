export type SqlParameter = string | number | bigint | Uint8Array | null

/**
 * 与驱动无关的 SQL 数据库端口：Node 侧由 node:sqlite 实现，浏览器侧由 sqlite-wasm 实现。
 */
export interface SqlDatabase {
  all<T>(sql: string, params?: readonly SqlParameter[]): Promise<T[]>
  get<T>(sql: string, params?: readonly SqlParameter[]): Promise<T | undefined>
  run(sql: string, params?: readonly SqlParameter[]): Promise<void>
  exec(sql: string): Promise<void>
  transaction<T>(work: (db: SqlDatabase) => Promise<T>): Promise<T>
}
