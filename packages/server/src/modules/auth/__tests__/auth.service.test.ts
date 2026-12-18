import { join } from 'node:path'

import { AppError, provide } from '@platform/hono'
import { sql } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/pglite/migrator'
import type { Db } from 'server/db'
import { createDb } from 'server/db'
import { ClockSymbol } from 'server/lib/clock'
import { SessionTokenSymbol } from 'server/lib/token'

import { AuthRepository } from '../auth.repository'
import { AuthService } from '../auth.service'

const MIGRATIONS_FOLDER = join(import.meta.dirname, '..', '..', '..', 'db', 'migrations')

let db: Db
let service: AuthService
let now: Date
let tokenSeed: number

beforeAll(async () => {
  db = createDb()
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER })
})

beforeEach(async () => {
  // 每个用例都从空表开始，迁移本身由上面的 beforeAll 执行一次
  await db.execute(sql`TRUNCATE users, sessions RESTART IDENTITY CASCADE`)

  now = new Date('2026-01-01T00:00:00.000Z')
  tokenSeed = 0

  // 测试不启动模块，直接覆盖容器里的依赖：可控时钟 + 自增 token；Db 在调用 service 方法时显式传入
  provide(AuthRepository, new AuthRepository())
  provide(ClockSymbol, { now: () => now })
  provide(SessionTokenSymbol, () => {
    tokenSeed += 1
    return `token-${tokenSeed}`
  })

  service = new AuthService()
})

test('注册写入用户与会话，密码以 PBKDF2 哈希存储', async () => {
  const session = await service.register(db, { email: 'jack@example.com', password: 'password123' })

  expect(session.user.email).toBe('jack@example.com')
  expect(session.token).toBe('default.token-1')
  expect(session.expiresAt).toBe('2026-01-08T00:00:00.000Z')

  const result = await db.execute(sql`SELECT password_hash FROM users WHERE email = 'jack@example.com'`)
  const passwordHash = String((result.rows[0] as { password_hash: string }).password_hash)

  expect(passwordHash.startsWith('pbkdf2$')).toBe(true)
  expect(passwordHash).not.toContain('password123')
})

test('会话 token 绑定签发时所在的数据源', async () => {
  const session = await service.register(db, { email: 'tenant@example.com', password: 'password123' }, 'tenant-a')

  expect(session.token).toBe('tenant-a.token-1')
  await expect(service.getCurrentUser(db, session.token)).resolves.toEqual({ id: 1, email: 'tenant@example.com' })
})

test('重复邮箱注册抛 CONFLICT，且不会写入第二条用户', async () => {
  await service.register(db, { email: 'jack@example.com', password: 'password123' })

  await expect(service.register(db, { email: 'jack@example.com', password: 'password123' })).rejects.toMatchObject({
    name: 'AppError',
    code: 'CONFLICT',
    message: '该邮箱已注册',
  })

  const result = await db.execute(sql`SELECT count(*)::int AS total FROM users`)
  expect(result.rows[0]).toEqual({ total: 1 })
})

test('并发注册同一邮箱只有一个成功，另一个返回 CONFLICT', async () => {
  const results = await Promise.allSettled([
    service.register(db, { email: 'race@example.com', password: 'password123' }),
    service.register(db, { email: 'race@example.com', password: 'password123' }),
  ])

  const fulfilled = results.filter(result => result.status === 'fulfilled')
  const rejected = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected')

  expect(fulfilled).toHaveLength(1)
  expect(rejected).toHaveLength(1)
  expect(rejected[0]?.reason).toMatchObject({ name: 'AppError', code: 'CONFLICT', message: '该邮箱已注册' })
})

test('登录成功签发新会话，密码错误抛 UNAUTHORIZED', async () => {
  await service.register(db, { email: 'jack@example.com', password: 'password123' })

  const session = await service.login(db, { email: 'jack@example.com', password: 'password123' })
  expect(session.token).toBe('default.token-2')

  await expect(service.login(db, { email: 'jack@example.com', password: 'wrong-password' })).rejects.toBeInstanceOf(
    AppError
  )
  await expect(service.login(db, { email: 'nobody@example.com', password: 'password123' })).rejects.toMatchObject({
    code: 'UNAUTHORIZED',
    message: '邮箱或密码错误',
  })
})

test('getCurrentUser 校验会话有效期，过期后抛 UNAUTHORIZED', async () => {
  const session = await service.register(db, { email: 'jack@example.com', password: 'password123' })

  await expect(service.getCurrentUser(db, session.token)).resolves.toEqual({ id: 1, email: 'jack@example.com' })
  await expect(service.getCurrentUser(db, undefined)).rejects.toMatchObject({ message: '请先登录' })

  // 会话有效期 7 天，往后挪 8 天即过期
  now = new Date('2026-01-09T00:00:00.000Z')
  await expect(service.getCurrentUser(db, session.token)).rejects.toMatchObject({
    message: '登录状态已失效，请重新登录',
  })
})

test('连续登录失败达到上限后返回 TOO_MANY_REQUESTS', async () => {
  await service.register(db, { email: 'limit@example.com', password: 'password123' })

  for (let attempt = 0; attempt < 10; attempt += 1) {
    await expect(service.login(db, { email: 'limit@example.com', password: 'wrong-password' })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    })
  }

  await expect(service.login(db, { email: 'limit@example.com', password: 'password123' })).rejects.toMatchObject({
    code: 'TOO_MANY_REQUESTS',
  })
})

test('签发新会话时清理已过期会话', async () => {
  await service.register(db, { email: 'cleanup@example.com', password: 'password123' })

  now = new Date('2026-01-09T00:00:00.000Z')
  await service.login(db, { email: 'cleanup@example.com', password: 'password123' })

  const result = await db.execute(sql`SELECT count(*)::int AS total FROM sessions`)
  expect(result.rows[0]).toEqual({ total: 1 })
})

test('logout 删除会话，重复退出与空 token 都不报错', async () => {
  const session = await service.register(db, { email: 'jack@example.com', password: 'password123' })

  await service.logout(db, session.token)
  await expect(service.getCurrentUser(db, session.token)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })

  await expect(service.logout(db, session.token)).resolves.toBeUndefined()
  await expect(service.logout(db, undefined)).resolves.toBeUndefined()
})
