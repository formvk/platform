import type { Migration } from '../migrations'

export const pgliteMigrations: readonly Migration[] = [
  {
    version: 1,
    statements: [
      `CREATE TABLE IF NOT EXISTS app_stats (
        id INTEGER PRIMARY KEY,
        users INTEGER NOT NULL,
        forms INTEGER NOT NULL,
        submissions INTEGER NOT NULL
      )`,
      `INSERT INTO app_stats (id, users, forms, submissions) VALUES (1, 128, 36, 12048) ON CONFLICT (id) DO NOTHING`,
    ],
  },
  {
    version: 2,
    statements: [
      `CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS sessions_user_id_index ON sessions (user_id)`,
    ],
  },
]
