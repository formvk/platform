import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'postgresql',
  driver: 'pglite',
  schema: './src/db/workspace-schema.ts',
  out: './src/db/migrations/workspace',
  dbCredentials: { url: './pgdata-workspace' },
})
