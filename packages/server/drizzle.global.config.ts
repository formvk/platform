import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'postgresql',
  driver: 'pglite',
  schema: './src/db/global-schema.ts',
  out: './src/db/migrations/global',
  dbCredentials: { url: './pgdata-global' },
})
