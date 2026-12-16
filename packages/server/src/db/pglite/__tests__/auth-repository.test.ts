import { PGlite } from '@electric-sql/pglite'
import { expect, test } from 'vite-plus/test'

import { runMigrations } from '../../migrations'
import { pgliteMigrations } from '../migrations'
import { createPgliteSessionRepository } from '../session-repository'
import { createPgliteUserRepository } from '../user-repository'

async function createDatabase(): Promise<PGlite> {
  const client = new PGlite()
  await runMigrations(client, pgliteMigrations)
  return client
}

test('用户仓储按邮箱与 id 读取刚创建的用户', async () => {
  const client = await createDatabase()
  const users = createPgliteUserRepository(client)

  const created = await users.create({
    email: 'user@example.com',
    passwordHash: 'pbkdf2$1$salt$hash',
    createdAt: '2026-01-01T00:00:00.000Z',
  })

  await expect(users.findByEmail('user@example.com')).resolves.toEqual(created)
  await expect(users.findById(created.id)).resolves.toEqual(created)
  await expect(users.findByEmail('nobody@example.com')).resolves.toBeUndefined()
})

test('会话仓储只返回未过期的会话，并可删除', async () => {
  const client = await createDatabase()
  const users = createPgliteUserRepository(client)
  const sessions = createPgliteSessionRepository(client)

  const user = await users.create({
    email: 'user@example.com',
    passwordHash: 'hash',
    createdAt: '2026-01-01T00:00:00.000Z',
  })

  await sessions.create({
    token: 'valid-token',
    userId: user.id,
    createdAt: '2026-01-01T00:00:00.000Z',
    expiresAt: '2026-01-08T00:00:00.000Z',
  })
  await sessions.create({
    token: 'expired-token',
    userId: user.id,
    createdAt: '2025-12-01T00:00:00.000Z',
    expiresAt: '2025-12-08T00:00:00.000Z',
  })

  await expect(sessions.findValid('valid-token', '2026-01-02T00:00:00.000Z')).resolves.toMatchObject({
    token: 'valid-token',
    userId: user.id,
  })
  await expect(sessions.findValid('expired-token', '2026-01-02T00:00:00.000Z')).resolves.toBeUndefined()
  await expect(sessions.findValid('missing-token', '2026-01-02T00:00:00.000Z')).resolves.toBeUndefined()

  await sessions.deleteByToken('valid-token')
  await expect(sessions.findValid('valid-token', '2026-01-02T00:00:00.000Z')).resolves.toBeUndefined()
})
