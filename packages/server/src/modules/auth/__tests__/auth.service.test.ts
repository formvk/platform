import { join } from 'node:path'

import { AppError, provide } from '@platform/hono'
import { UserRole, WorkspaceRole, WorkspaceType } from '@platform/types'
import { sql } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/pglite/migrator'
import type { Db } from 'server/db'
import { closeDb, createDb, getWorkspaceDb, setDataSourceInitializer } from 'server/db'
import { ClockSymbol } from 'server/lib/clock'
import { SessionTokenSymbol, WorkspaceIdSymbol } from 'server/lib/token'
import { MembersRepository } from 'server/modules/workspaces/members/members.repository'
import { WorkspaceRepository } from 'server/modules/workspaces/workspace/workspace.repository'

import type { RegisterInput } from '../auth.dto'
import { AuthRepository } from '../auth.repository'
import { AuthService } from '../auth.service'

const MIGRATIONS_ROOT = join(import.meta.dirname, '..', '..', '..', 'db', 'migrations')

let db: Db
let service: AuthService
let now: Date
let tokenSeed: number
let workspaceSeed: number

/** 测试用注册入参：默认用户名取邮箱前缀，可按需覆盖 */
function registerInput(email: string, overrides: Partial<RegisterInput> = {}): RegisterInput {
  return { username: email.split('@')[0] ?? email, email, password: 'password123', ...overrides }
}

beforeAll(async () => {
  process.env.PGLITE_DATA_DIR = 'memory://'
  setDataSourceInitializer(async (targetDb, kind) => {
    await migrate(targetDb, { migrationsFolder: join(MIGRATIONS_ROOT, kind) })
  })
  db = createDb()
  await migrate(db, { migrationsFolder: join(MIGRATIONS_ROOT, 'global') })
})

afterEach(async () => {
  await closeDb()
  await db.execute(sql`TRUNCATE users, sessions, workspaces RESTART IDENTITY CASCADE`)
})

afterAll(async () => {
  setDataSourceInitializer(null)
  delete process.env.PGLITE_DATA_DIR
  delete process.env.SUPER_ADMIN_EMAIL
  await closeDb()
})

beforeEach(() => {
  now = new Date('2026-01-01T00:00:00.000Z')
  tokenSeed = 0
  workspaceSeed = 0
  delete process.env.SUPER_ADMIN_EMAIL

  provide(AuthRepository, new AuthRepository())
  provide(WorkspaceRepository, new WorkspaceRepository())
  provide(MembersRepository, new MembersRepository())
  provide(ClockSymbol, { now: () => now })
  provide(SessionTokenSymbol, () => {
    tokenSeed += 1
    return `token-${tokenSeed}`
  })
  provide(WorkspaceIdSymbol, () => {
    workspaceSeed += 1
    return `ws_${workspaceSeed}`
  })

  service = new AuthService()
})

test('注册写入用户、个人工作空间、owner 成员与会话，密码以 PBKDF2 哈希存储', async () => {
  const session = await service.register(
    db,
    registerInput('jack@example.com', { username: '杰克', avatar: 'https://example.com/avatar.png' })
  )

  expect(session.user).toEqual({
    id: 1,
    email: 'jack@example.com',
    username: '杰克',
    avatar: 'https://example.com/avatar.png',
    role: UserRole.SuperAdmin,
    canCreateTeamWorkspace: false,
    personalWorkspaceId: 'ws_1',
  })
  expect(session.token).toBe('token-1')
  expect(session.expiresAt).toBe('2026-01-08T00:00:00.000Z')

  const result = await db.execute(sql`SELECT password_hash FROM users WHERE email = 'jack@example.com'`)
  const passwordHash = String((result.rows[0] as { password_hash: string }).password_hash)
  expect(passwordHash.startsWith('pbkdf2$')).toBe(true)
  expect(passwordHash).not.toContain('password123')

  const workspace = await db.execute(sql`SELECT type, name, owner_id FROM workspaces WHERE id = 'ws_1'`)
  expect(workspace.rows[0]).toEqual({
    type: WorkspaceType.Personal,
    name: '杰克 的个人空间',
    owner_id: 1,
  })

  const workspaceDb = await getWorkspaceDb('ws_1')
  const members = await workspaceDb.execute(sql`SELECT user_id, role FROM workspace_members`)
  expect(members.rows).toEqual([{ user_id: 1, role: WorkspaceRole.Owner }])
})

test('后续注册用户为普通用户，SUPER_ADMIN_EMAIL 指定邮箱注册时提升为超级管理员', async () => {
  await service.register(db, registerInput('first@example.com'))

  const second = await service.register(db, registerInput('second@example.com'))
  expect(second.user.role).toBe(UserRole.User)

  process.env.SUPER_ADMIN_EMAIL = 'Boss@Example.com'
  const boss = await service.register(db, registerInput('boss@example.com'))
  expect(boss.user.role).toBe(UserRole.SuperAdmin)
})

test('重复邮箱注册抛 CONFLICT，且不会写入第二条用户', async () => {
  await service.register(db, registerInput('jack@example.com'))

  await expect(service.register(db, registerInput('jack@example.com'))).rejects.toMatchObject({
    name: 'AppError',
    code: 'CONFLICT',
    message: '该邮箱已注册',
  })

  const result = await db.execute(sql`SELECT count(*)::int AS total FROM users`)
  expect(result.rows[0]).toEqual({ total: 1 })
})

test('并发注册同一邮箱只有一个成功，另一个返回 CONFLICT', async () => {
  const results = await Promise.allSettled([
    service.register(db, registerInput('race@example.com')),
    service.register(db, registerInput('race@example.com')),
  ])

  const fulfilled = results.filter(result => result.status === 'fulfilled')
  const rejected = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected')

  expect(fulfilled).toHaveLength(1)
  expect(rejected).toHaveLength(1)
  expect(rejected[0]?.reason).toMatchObject({ name: 'AppError', code: 'CONFLICT', message: '该邮箱已注册' })
})

test('登录成功签发新会话，密码错误抛 UNAUTHORIZED', async () => {
  await service.register(db, registerInput('jack@example.com'))

  const session = await service.login(db, { email: 'jack@example.com', password: 'password123' })
  expect(session.token).toBe('token-2')
  expect(session.user.personalWorkspaceId).toBe('ws_1')

  await expect(service.login(db, { email: 'jack@example.com', password: 'wrong-password' })).rejects.toBeInstanceOf(
    AppError
  )
  await expect(service.login(db, { email: 'nobody@example.com', password: 'password123' })).rejects.toMatchObject({
    code: 'UNAUTHORIZED',
    message: '邮箱或密码错误',
  })
})

test('getCurrentUser 校验会话有效期，过期后抛 UNAUTHORIZED', async () => {
  const session = await service.register(db, registerInput('jack@example.com'))

  await expect(service.getCurrentUser(db, session.token)).resolves.toEqual(session.user)
  await expect(service.getCurrentUser(db, undefined)).rejects.toMatchObject({ message: '请先登录' })

  // 会话有效期 7 天，往后挪 8 天即过期
  now = new Date('2026-01-09T00:00:00.000Z')
  await expect(service.getCurrentUser(db, session.token)).rejects.toMatchObject({
    message: '登录状态已失效，请重新登录',
  })
})

test('修改资料更新用户名与头像，可清空头像', async () => {
  const session = await service.register(db, registerInput('jack@example.com'))

  const updated = await service.updateProfile(db, session.user.id, {
    username: '新名字',
    avatar: 'data:image/png;base64,AAAA',
  })
  expect(updated).toMatchObject({ username: '新名字', avatar: 'data:image/png;base64,AAAA' })

  const cleared = await service.updateProfile(db, session.user.id, { avatar: '' })
  expect(cleared).toMatchObject({ username: '新名字', avatar: '' })
})

test('修改密码校验当前密码，修改后旧密码不可登录、新密码可登录', async () => {
  const session = await service.register(db, registerInput('jack@example.com'))

  await expect(
    service.changePassword(db, session.user.id, { currentPassword: 'wrong-password', newPassword: 'new-password' })
  ).rejects.toMatchObject({ code: 'INVALID_INPUT', message: '当前密码不正确' })

  await expect(
    service.changePassword(db, session.user.id, { currentPassword: 'password123', newPassword: 'password123' })
  ).rejects.toMatchObject({ code: 'INVALID_INPUT', message: '新密码不能与当前密码相同' })

  await expect(
    service.changePassword(db, session.user.id, { currentPassword: 'password123', newPassword: 'new-password' })
  ).resolves.toEqual({ ok: true })

  await expect(service.login(db, { email: 'jack@example.com', password: 'password123' })).rejects.toMatchObject({
    code: 'UNAUTHORIZED',
  })
  await expect(service.login(db, { email: 'jack@example.com', password: 'new-password' })).resolves.toMatchObject({
    user: { email: 'jack@example.com' },
  })
})

test('连续登录失败达到上限后返回 TOO_MANY_REQUESTS', async () => {
  await service.register(db, registerInput('limit@example.com'))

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
  await service.register(db, registerInput('cleanup@example.com'))

  now = new Date('2026-01-09T00:00:00.000Z')
  await service.login(db, { email: 'cleanup@example.com', password: 'password123' })

  const result = await db.execute(sql`SELECT count(*)::int AS total FROM sessions WHERE deleted_at IS NULL`)
  expect(result.rows[0]).toEqual({ total: 1 })

  const marked = await db.execute(sql`SELECT count(*)::int AS total FROM sessions WHERE deleted_at IS NOT NULL`)
  expect(marked.rows[0]).toEqual({ total: 1 })
})

test('logout 标记会话失效，重复退出与空 token 都不报错', async () => {
  const session = await service.register(db, registerInput('jack@example.com'))

  await service.logout(db, session.token)
  await expect(service.getCurrentUser(db, session.token)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })

  const rows = await db.execute(sql`SELECT deleted_at FROM sessions WHERE token = ${session.token}`)
  expect((rows.rows[0] as { deleted_at: string | null }).deleted_at).toBeTruthy()

  await expect(service.logout(db, session.token)).resolves.toBeUndefined()
  await expect(service.logout(db, undefined)).resolves.toBeUndefined()
})
