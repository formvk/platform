interface DrizzleMigration {
  idx: number
  when: number
  tag: string
  hash: string
  sql: string[]
}

declare module 'virtual:drizzle-global-migrations.sql' {
  const migrations: DrizzleMigration[]
  export default migrations
}

declare module 'virtual:drizzle-workspace-migrations.sql' {
  const migrations: DrizzleMigration[]
  export default migrations
}
