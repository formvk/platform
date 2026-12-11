import type { Migration } from '../migrations'

export const sqliteMigrations: readonly Migration[] = [
  {
    version: 1,
    statements: [
      `CREATE TABLE IF NOT EXISTS app_stats (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        users INTEGER NOT NULL,
        forms INTEGER NOT NULL,
        submissions INTEGER NOT NULL
      )`,
      `INSERT INTO app_stats (id, users, forms, submissions) VALUES (1, 128, 36, 12048) ON CONFLICT (id) DO NOTHING`,
    ],
  },
]
