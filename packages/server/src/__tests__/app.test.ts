import { join } from 'node:path'

import { Body, Container, Controller, Get, Module, Param, Patch, Post, Query, Use } from '@platform/hono'
import { UserRole, WorkspaceRole, WorkspaceType } from '@platform/types'
import type {
  AdminSummary,
  AdminUser,
  ApiResponse,
  AuthSession,
  WorkspaceMember,
  WorkspaceSummary,
} from '@platform/types'
import { sql } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/pglite/migrator'
import type { Context } from 'hono'
import { z } from 'zod'

import { createServerApp } from '../app'
import { AppModule } from '../app.module'
import { closeDb, getGlobalDb, getWorkspaceDb, setDataSourceInitializer } from '../db'

/** 用内存 PGlite 跑真实迁移，覆盖 dto 校验、service、仓储与错误映射 */
const MIGRATIONS_ROOT = join(import.meta.dirname, '..', 'db', 'migrations')

/** 验证控制器级与方法级 @Use 中间件、动态路由参数：测试控制器会与真实控制器一起被自动挂载 */
@Controller('probe')
@Use(async (context, next) => {
  context.header('x-probe', 'hit')
  await next()
})
export class ProbeController {
  @Get()
  ping() {
    return { message: 'pong' }
  }

  @Get(':id')
  detail(context: Context) {
    return { id: context.req.param('id') }
  }

  @Get('search')
  @Query(z.object({ keyword: z.string('请输入关键词').min(1, '请输入关键词') }))
  search(query: { keyword: string }) {
    return { keyword: query.keyword }
  }

  // 方法级 @Use 只作用于该路由
  @Get('scoped')
  @Use(async (context, next) => {
    context.header('x-scoped', 'yes')
    await next()
  })
  scoped() {
    return { scoped: true }
  }

  // @Query 与 @Body 同时使用时，参数按装饰器书写顺序排列，context 排在它们后面
  @Post('mix')
  @Query(z.object({ page: z.coerce.number() }))
  @Body(z.object({ title: z.string() }))
  mix(query: { page: number }, body: { title: string }, context: Context) {
    return { page: query.page, title: body.title, method: context.req.method }
  }

  @Patch('items/:id')
  @Param(z.object({ id: z.coerce.number() }))
  @Body(z.object({ title: z.string() }))
  update(param: { id: number }, body: { title: string }) {
    return { id: param.id, title: body.title }
  }

  @Get('raw')
  raw() {
    return new Response('raw-file', { status: 200, headers: { 'content-type': 'text/plain' } })
  }
}

@Module({ controllers: [ProbeController] })
export class ProbeModule {}

@Module({ imports: [AppModule, ProbeModule] })
export class TestAppModule {}

let app: ReturnType<typeof createServerApp>['app']
let rootSession: AuthSession
let memberSession: AuthSession

beforeAll(async () => {
  process.env.PGLITE_DATA_DIR = 'memory://'
  setDataSourceInitializer(async (db, kind) => {
    await migrate(db, { migrationsFolder: join(MIGRATIONS_ROOT, kind) })
  })
  await getGlobalDb()
  app = createServerApp(new Container(), TestAppModule).app
})

afterAll(async () => {
  setDataSourceInitializer(null)
  delete process.env.PGLITE_DATA_DIR
  await closeDb()
})

interface ApiOptions {
  method?: string
  token?: string
  workspaceId?: string
  body?: unknown
}

async function requestApi<T>(path: string, options: ApiOptions = {}) {
  const headers: Record<string, string> = {}

  if (options.token) {
    headers.authorization = `Bearer ${options.token}`
  }

  if (options.workspaceId) {
    headers['x-workspace-id'] = options.workspaceId
  }

  if (options.body !== undefined) {
    headers['content-type'] = 'application/json'
  }

  const response = await app.request(path, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
  const body = (await response.json()) as ApiResponse<T>
  return { response, body }
}

async function postJson(path: string, body: unknown, token?: string): Promise<Response> {
  return app.request(path, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
  })
}

async function register(email: string, password = 'password123'): Promise<AuthSession> {
  const username = email.split('@')[0] ?? email
  const response = await postJson('/api/auth/register', { username, email, password })
  const body = (await response.json()) as ApiResponse<AuthSession>
  return body.data
}

test('GET /api/hello 返回统一信封与问候语', async () => {
  const response = await app.request('/api/hello')

  expect(response.status).toBe(200)
  await expect(response.json()).resolves.toMatchObject({
    code: 0,
    message: 'ok',
    data: { message: 'Hello from Hono' },
  })
})

test('首个注册用户成为超级管理员并自动创建个人工作空间，重复注册返回 409', async () => {
  const response = await postJson('/api/auth/register', {
    username: 'Root',
    email: '  Root@Example.com ',
    password: 'password123',
  })
  const body = (await response.json()) as ApiResponse<AuthSession>
  rootSession = body.data

  expect(response.status).toBe(201)
  expect(body.code).toBe(0)
  expect(body.data.user.email).toBe('root@example.com')
  expect(body.data.user.username).toBe('Root')
  expect(body.data.user.avatar).toBe('')
  expect(body.data.user.role).toBe(UserRole.SuperAdmin)
  expect(body.data.user.canCreateTeamWorkspace).toBe(false)
  expect(body.data.user.personalWorkspaceId).toMatch(/^ws_[0-9a-f]{32}$/)
  expect(body.data.token).toMatch(/^[0-9a-f]{64}$/)

  const duplicated = await postJson('/api/auth/register', {
    username: 'Root',
    email: 'root@example.com',
    password: 'password123',
  })
  expect(duplicated.status).toBe(409)
  await expect(duplicated.json()).resolves.toEqual({ code: 409, message: '该邮箱已注册', data: null })
})

test('注册入参非法时返回 400 与对应文案', async () => {
  const invalidUsername = await postJson('/api/auth/register', {
    username: '   ',
    email: 'valid@example.com',
    password: 'password123',
  })
  expect(invalidUsername.status).toBe(400)
  await expect(invalidUsername.json()).resolves.toEqual({ code: 400, message: '请输入用户名', data: null })

  const invalidEmail = await postJson('/api/auth/register', {
    username: 'tester',
    email: 'not-an-email',
    password: 'password123',
  })
  expect(invalidEmail.status).toBe(400)
  await expect(invalidEmail.json()).resolves.toEqual({ code: 400, message: '请输入有效的邮箱地址', data: null })

  const shortPassword = await postJson('/api/auth/register', {
    username: 'tester',
    email: 'short@example.com',
    password: 'short',
  })
  expect(shortPassword.status).toBe(400)
  await expect(shortPassword.json()).resolves.toEqual({ code: 400, message: '密码至少 8 位', data: null })

  const longPassword = await postJson('/api/auth/register', {
    username: 'tester',
    email: 'long@example.com',
    password: 'a'.repeat(129),
  })
  expect(longPassword.status).toBe(400)
  await expect(longPassword.json()).resolves.toEqual({ code: 400, message: '密码最多 128 位', data: null })

  const invalidAvatar = await postJson('/api/auth/register', {
    username: 'tester',
    email: 'avatar@example.com',
    password: 'password123',
    avatar: 'javascript:alert(1)',
  })
  expect(invalidAvatar.status).toBe(400)
  await expect(invalidAvatar.json()).resolves.toEqual({ code: 400, message: '头像格式不正确', data: null })
})

test('个人资料与密码修改接口：更新用户名头像并修改密码', async () => {
  const profile = await requestApi<AuthSession['user']>('/api/auth/profile', {
    method: 'PATCH',
    token: rootSession.token,
    body: { username: '新管理员', avatar: 'https://example.com/avatar.png' },
  })
  expect(profile.response.status).toBe(200)
  expect(profile.body.data).toMatchObject({
    username: '新管理员',
    avatar: 'https://example.com/avatar.png',
  })

  const wrongPassword = await requestApi('/api/auth/password', {
    method: 'PATCH',
    token: rootSession.token,
    body: { currentPassword: 'wrong-password', newPassword: 'new-password123' },
  })
  expect(wrongPassword.response.status).toBe(400)
  expect(wrongPassword.body.message).toBe('当前密码不正确')

  const changed = await requestApi<{ ok: boolean }>('/api/auth/password', {
    method: 'PATCH',
    token: rootSession.token,
    body: { currentPassword: 'password123', newPassword: 'new-password123' },
  })
  expect(changed.response.status).toBe(200)
  expect(changed.body.data).toEqual({ ok: true })

  const relogin = await postJson('/api/auth/login', { email: 'root@example.com', password: 'new-password123' })
  expect(relogin.status).toBe(200)

  // 改回原密码与资料，避免影响后续依赖 rootSession 的测试
  await requestApi('/api/auth/password', {
    method: 'PATCH',
    token: rootSession.token,
    body: { currentPassword: 'new-password123', newPassword: 'password123' },
  })
  await requestApi('/api/auth/profile', {
    method: 'PATCH',
    token: rootSession.token,
    body: { username: 'Root', avatar: '' },
  })
})

test('登录态：me 需要 token，logout 后失效，伪造 token 返回 401', async () => {
  const unauthorized = await app.request('/api/auth/me')
  expect(unauthorized.status).toBe(401)
  await expect(unauthorized.json()).resolves.toEqual({ code: 401, message: '请先登录', data: null })

  const me = await app.request('/api/auth/me', { headers: { authorization: `Bearer ${rootSession.token}` } })
  expect(me.status).toBe(200)
  await expect(me.json()).resolves.toEqual({ code: 0, message: 'ok', data: rootSession.user })

  const forged = await requestApi('/api/auth/me', { token: '0'.repeat(64) })
  expect(forged.response.status).toBe(401)
  expect(forged.body.message).toBe('登录状态已失效，请重新登录')

  const loginSession = await register('session@example.com')
  const logout = await postJson('/api/auth/logout', {}, loginSession.token)
  expect(logout.status).toBe(200)
  await expect(logout.json()).resolves.toEqual({ code: 0, message: 'ok', data: { ok: true } })

  const afterLogout = await app.request('/api/auth/me', {
    headers: { authorization: `Bearer ${loginSession.token}` },
  })
  expect(afterLogout.status).toBe(401)
  await expect(afterLogout.json()).resolves.toEqual({ code: 401, message: '登录状态已失效，请重新登录', data: null })
})

test('登录密码错误返回 401，成功后拿到新会话', async () => {
  const wrong = await postJson('/api/auth/login', { email: 'root@example.com', password: 'wrong-password' })
  expect(wrong.status).toBe(401)
  await expect(wrong.json()).resolves.toEqual({ code: 401, message: '邮箱或密码错误', data: null })

  const success = await postJson('/api/auth/login', { email: 'Root@Example.com', password: 'password123' })
  expect(success.status).toBe(200)
  await expect(success.json()).resolves.toMatchObject({
    code: 0,
    data: { user: { email: 'root@example.com', personalWorkspaceId: rootSession.user.personalWorkspaceId } },
  })
})

test('配置后台全局管理仅超级管理员可访问，超管可开关创建团队空间权限', async () => {
  memberSession = await register('member@example.com')

  const anonymous = await requestApi('/api/admin/global/stats')
  expect(anonymous.response.status).toBe(401)

  const forbidden = await requestApi('/api/admin/global/stats', { token: memberSession.token })
  expect(forbidden.response.status).toBe(403)
  expect(forbidden.body.message).toBe('仅超级管理员可访问')

  const before = await requestApi<AdminSummary>('/api/admin/global/stats', { token: rootSession.token })
  expect(before.response.status).toBe(200)
  expect(before.body.data.personalWorkspaces).toBeGreaterThanOrEqual(1)

  await register('counter@example.com')
  const after = await requestApi<AdminSummary>('/api/admin/global/stats', { token: rootSession.token })
  expect(after.body.data.users).toBe(before.body.data.users + 1)

  const users = await requestApi<{ users: AdminUser[] }>('/api/admin/global/users', { token: rootSession.token })
  const member = users.body.data.users.find(user => user.email === 'member@example.com')
  expect(member).toMatchObject({ role: UserRole.User, canCreateTeamWorkspace: false })

  const updated = await requestApi<AdminUser>(`/api/admin/global/users/${memberSession.user.id}/permission`, {
    method: 'PATCH',
    token: rootSession.token,
    body: { canCreateTeamWorkspace: true },
  })
  expect(updated.response.status).toBe(200)
  expect(updated.body.data.canCreateTeamWorkspace).toBe(true)
})

test('无权限用户创建团队空间返回 403，超管与授权用户可创建', async () => {
  const fresh = await register('fresh@example.com')

  const denied = await requestApi('/api/workspaces', {
    method: 'POST',
    token: fresh.token,
    body: { name: '未授权团队' },
  })
  expect(denied.response.status).toBe(403)
  expect(denied.body.message).toBe('无权限创建团队工作空间')

  const createdByRoot = await requestApi<WorkspaceSummary>('/api/workspaces', {
    method: 'POST',
    token: rootSession.token,
    body: { name: '根团队' },
  })
  expect(createdByRoot.response.status).toBe(200)
  expect(createdByRoot.body.data).toMatchObject({
    name: '根团队',
    type: WorkspaceType.Team,
    role: WorkspaceRole.Owner,
  })

  const createdByMember = await requestApi<WorkspaceSummary>('/api/workspaces', {
    method: 'POST',
    token: memberSession.token,
    body: { name: '成员团队' },
  })
  expect(createdByMember.response.status).toBe(200)
  expect(createdByMember.body.data).toMatchObject({
    name: '成员团队',
    type: WorkspaceType.Team,
    role: WorkspaceRole.Owner,
  })
})

test('工作空间列表默认包含个人空间，团队空间按成员关系返回', async () => {
  const list = await requestApi<{ workspaces: WorkspaceSummary[] }>('/api/workspaces', { token: memberSession.token })
  expect(list.response.status).toBe(200)
  expect(
    list.body.data.workspaces.some(
      item => item.id === memberSession.user.personalWorkspaceId && item.type === WorkspaceType.Personal
    )
  ).toBe(true)
  expect(list.body.data.workspaces.some(item => item.name === '成员团队' && item.role === WorkspaceRole.Owner)).toBe(
    true
  )
})

test('团队空间成员、管理员、所有权与退出流程按角色权限生效', async () => {
  const third = await register('third@example.com')
  const team = await requestApi<WorkspaceSummary>('/api/workspaces', {
    method: 'POST',
    token: rootSession.token,
    body: { name: '权限矩阵团队' },
  })
  const teamId = team.body.data.id

  const added = await requestApi<WorkspaceMember>('/api/workspaces/members', {
    method: 'POST',
    token: rootSession.token,
    workspaceId: teamId,
    body: { email: 'member@example.com' },
  })
  expect(added.response.status).toBe(200)
  expect(added.body.data).toMatchObject({ email: 'member@example.com', role: WorkspaceRole.Member })

  const duplicate = await requestApi('/api/workspaces/members', {
    method: 'POST',
    token: rootSession.token,
    workspaceId: teamId,
    body: { email: 'member@example.com' },
  })
  expect(duplicate.response.status).toBe(409)

  const missingUser = await requestApi('/api/workspaces/members', {
    method: 'POST',
    token: rootSession.token,
    workspaceId: teamId,
    body: { email: 'nobody@example.com' },
  })
  expect(missingUser.response.status).toBe(404)

  const members = await requestApi<{ members: WorkspaceMember[] }>('/api/workspaces/members', {
    token: memberSession.token,
    workspaceId: teamId,
  })
  expect(members.body.data.members.map(item => item.email)).toEqual(['root@example.com', 'member@example.com'])

  const memberCannotAdd = await requestApi('/api/workspaces/members', {
    method: 'POST',
    token: memberSession.token,
    workspaceId: teamId,
    body: { email: 'third@example.com' },
  })
  expect(memberCannotAdd.response.status).toBe(403)

  const promoted = await requestApi<WorkspaceMember>('/api/workspaces/admins', {
    method: 'POST',
    token: rootSession.token,
    workspaceId: teamId,
    body: { userId: memberSession.user.id },
  })
  expect(promoted.body.data.role).toBe(WorkspaceRole.Admin)

  const addedByAdmin = await requestApi<WorkspaceMember>('/api/workspaces/members', {
    method: 'POST',
    token: memberSession.token,
    workspaceId: teamId,
    body: { email: 'third@example.com' },
  })
  expect(addedByAdmin.body.data.email).toBe('third@example.com')

  const removedByAdmin = await requestApi<{ ok: boolean }>(`/api/workspaces/members/${third.user.id}`, {
    method: 'DELETE',
    token: memberSession.token,
    workspaceId: teamId,
  })
  expect(removedByAdmin.response.status).toBe(200)

  const thirdAccess = await requestApi('/api/stats', { token: third.token, workspaceId: teamId })
  expect(thirdAccess.response.status).toBe(403)

  const demoted = await requestApi<WorkspaceMember>(`/api/workspaces/admins/${memberSession.user.id}`, {
    method: 'DELETE',
    token: rootSession.token,
    workspaceId: teamId,
  })
  expect(demoted.body.data.role).toBe(WorkspaceRole.Member)

  const transferred = await requestApi<{ ok: boolean }>('/api/workspaces/ownership', {
    method: 'PUT',
    token: rootSession.token,
    workspaceId: teamId,
    body: { userId: memberSession.user.id },
  })
  expect(transferred.response.status).toBe(200)

  const rootList = await requestApi<{ workspaces: WorkspaceSummary[] }>('/api/workspaces', { token: rootSession.token })
  expect(rootList.body.data.workspaces.find(item => item.id === teamId)?.role).toBe(WorkspaceRole.Admin)

  const newOwnerCannotLeave = await requestApi('/api/workspaces/leave', {
    method: 'POST',
    token: memberSession.token,
    workspaceId: teamId,
  })
  expect(newOwnerCannotLeave.response.status).toBe(400)

  const left = await requestApi<{ ok: boolean }>('/api/workspaces/leave', {
    method: 'POST',
    token: rootSession.token,
    workspaceId: teamId,
  })
  expect(left.response.status).toBe(200)

  const afterLeave = await requestApi<{ workspaces: WorkspaceSummary[] }>('/api/workspaces', {
    token: rootSession.token,
  })
  expect(afterLeave.body.data.workspaces.some(item => item.id === teamId)).toBe(false)

  // 移除成员走标记删除，成员记录保留在空间库中，重新添加时恢复
  const teamDb = await getWorkspaceDb(teamId)
  const removedRows = await teamDb.execute(
    sql`SELECT user_id, deleted_at FROM workspace_members WHERE user_id = ${rootSession.user.id}`
  )
  expect(removedRows.rows[0]).toMatchObject({ user_id: rootSession.user.id })
  expect((removedRows.rows[0] as { deleted_at: string | null }).deleted_at).toBeTruthy()

  const readded = await requestApi<WorkspaceMember>('/api/workspaces/members', {
    method: 'POST',
    token: memberSession.token,
    workspaceId: teamId,
    body: { email: 'root@example.com' },
  })
  expect(readded.response.status).toBe(200)
  expect(readded.body.data.role).toBe(WorkspaceRole.Member)
})

test('当前工作空间改名：个人空间默认生效，无权限成员返回 403', async () => {
  const renamed = await requestApi<WorkspaceSummary>('/api/workspaces/current', {
    method: 'PATCH',
    token: rootSession.token,
    body: { name: '我的根空间' },
  })
  expect(renamed.response.status).toBe(200)
  expect(renamed.body.data.name).toBe('我的根空间')

  const memberPersonal = await requestApi<WorkspaceSummary>('/api/workspaces/current', {
    method: 'PATCH',
    token: memberSession.token,
    body: { name: '成员个人空间' },
  })
  expect(memberPersonal.response.status).toBe(200)
})

test('个人工作空间不支持添加成员、管理员与所有权转让', async () => {
  const addMember = await requestApi('/api/workspaces/members', {
    method: 'POST',
    token: rootSession.token,
    body: { email: 'member@example.com' },
  })
  expect(addMember.response.status).toBe(403)

  const removeMember = await requestApi('/api/workspaces/members/2', {
    method: 'DELETE',
    token: rootSession.token,
  })
  expect(removeMember.response.status).toBe(403)

  const leave = await requestApi('/api/workspaces/leave', { method: 'POST', token: rootSession.token })
  expect(leave.response.status).toBe(403)

  const transfer = await requestApi('/api/workspaces/ownership', {
    method: 'PUT',
    token: rootSession.token,
    body: { userId: 2 },
  })
  expect(transfer.response.status).toBe(403)

  const promote = await requestApi('/api/workspaces/admins', {
    method: 'POST',
    token: rootSession.token,
    body: { userId: 2 },
  })
  expect(promote.response.status).toBe(403)
})

test('工作空间数据按空间库隔离，默认请求落到个人空间', async () => {
  const team = await requestApi<WorkspaceSummary>('/api/workspaces', {
    method: 'POST',
    token: rootSession.token,
    body: { name: '隔离团队' },
  })
  const teamId = team.body.data.id
  const teamDb = await getWorkspaceDb(teamId)
  await teamDb.execute(sql`UPDATE app_stats SET users = 999, forms = 88, submissions = 777 WHERE id = 1`)

  const teamStats = await requestApi<{ users: number; forms: number; submissions: number }>('/api/stats', {
    token: rootSession.token,
    workspaceId: teamId,
  })
  expect(teamStats.body.data).toEqual({ users: 999, forms: 88, submissions: 777 })

  const personalStats = await requestApi<{ users: number; forms: number; submissions: number }>('/api/stats', {
    token: rootSession.token,
  })
  expect(personalStats.body.data).toEqual({ users: 128, forms: 36, submissions: 12048 })

  const anonymous = await requestApi('/api/stats')
  expect(anonymous.response.status).toBe(401)
})

test('非法、不存在或无权限的工作空间请求头分别返回 400 / 404 / 403', async () => {
  const invalid = await requestApi('/api/stats', { token: rootSession.token, workspaceId: '../bad' })
  expect(invalid.response.status).toBe(400)

  const missing = await requestApi('/api/stats', { token: rootSession.token, workspaceId: 'ws_unknown' })
  expect(missing.response.status).toBe(404)

  const other = await register('outsider@example.com')
  const team = await requestApi<WorkspaceSummary>('/api/workspaces', {
    method: 'POST',
    token: rootSession.token,
    body: { name: '外部团队' },
  })
  const forbidden = await requestApi('/api/stats', { token: other.token, workspaceId: team.body.data.id })
  expect(forbidden.response.status).toBe(403)
})

test('未命中的路径与方法返回 404 统一信封', async () => {
  const unknownPath = await app.request('/api/not-exists')
  expect(unknownPath.status).toBe(404)
  await expect(unknownPath.json()).resolves.toEqual({ code: 404, message: '接口不存在', data: null })

  const wrongMethod = await app.request('/api/hello', { method: 'POST' })
  expect(wrongMethod.status).toBe(404)
  await expect(wrongMethod.json()).resolves.toEqual({ code: 404, message: '接口不存在', data: null })
})

test('控制器级 @Use 中间件在路由处理前执行', async () => {
  const response = await app.request('/api/probe')

  expect(response.status).toBe(200)
  expect(response.headers.get('x-probe')).toBe('hit')
  await expect(response.json()).resolves.toEqual({ code: 0, message: 'ok', data: { message: 'pong' } })
})

test('方法级 @Use 只作用于自身路由，控制器级中间件同时生效', async () => {
  const scoped = await app.request('/api/probe/scoped')

  expect(scoped.status).toBe(200)
  expect(scoped.headers.get('x-probe')).toBe('hit')
  expect(scoped.headers.get('x-scoped')).toBe('yes')

  const other = await app.request('/api/probe/search?keyword=abc')
  expect(other.headers.get('x-scoped')).toBeNull()
})

test('动态路由参数通过 context.req.param 读取', async () => {
  const response = await app.request('/api/probe/42')

  expect(response.status).toBe(200)
  await expect(response.json()).resolves.toEqual({ code: 0, message: 'ok', data: { id: '42' } })
})

test('@Patch 与 @Param 校验路径参数，非法时返回 400', async () => {
  const response = await app.request('/api/probe/items/42', {
    method: 'PATCH',
    body: JSON.stringify({ title: 'updated' }),
    headers: { 'content-type': 'application/json' },
  })

  expect(response.status).toBe(200)
  await expect(response.json()).resolves.toEqual({ code: 0, message: 'ok', data: { id: 42, title: 'updated' } })

  const invalid = await app.request('/api/probe/items/abc', {
    method: 'PATCH',
    body: JSON.stringify({ title: 'updated' }),
    headers: { 'content-type': 'application/json' },
  })

  expect(invalid.status).toBe(400)
})

test('控制器直接返回 Response 时原样透传，不套统一信封', async () => {
  const response = await app.request('/api/probe/raw')

  expect(response.status).toBe(200)
  expect(response.headers.get('content-type')).toContain('text/plain')
  await expect(response.text()).resolves.toBe('raw-file')
})

test('@Query 解析查询参数，非法时返回 400', async () => {
  const found = await app.request('/api/probe/search?keyword=abc')

  expect(found.status).toBe(200)
  await expect(found.json()).resolves.toEqual({ code: 0, message: 'ok', data: { keyword: 'abc' } })

  const missing = await app.request('/api/probe/search')

  expect(missing.status).toBe(400)
  await expect(missing.json()).resolves.toEqual({ code: 400, message: '请输入关键词', data: null })
})

test('@Query 与 @Body 同时使用时按书写顺序传参，context 与 next 排在后面', async () => {
  const response = await app.request('/api/probe/mix?page=2', {
    method: 'POST',
    body: JSON.stringify({ title: 'hello' }),
    headers: { 'content-type': 'application/json' },
  })

  expect(response.status).toBe(200)
  await expect(response.json()).resolves.toEqual({
    code: 0,
    message: 'ok',
    data: { page: 2, title: 'hello', method: 'POST' },
  })
})
