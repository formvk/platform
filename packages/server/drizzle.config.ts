import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'postgresql',
  driver: 'pglite',
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
  // 仅 drizzle-kit 直连 PGlite 时使用，运行时数据目录由 lib/env.ts 决定
  dbCredentials: { url: './pgdata' },
})
