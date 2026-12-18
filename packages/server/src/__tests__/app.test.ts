import { join } from 'node:path'

import { Body, Container, Controller, Get, Module, Param, Patch, Post, Query, Use } from '@platform/hono'
import type { ApiResponse, AuthSession } from '@platform/types'
import { migrate } from 'drizzle-orm/pglite/migrator'
import type { Context } from 'hono'
import { z } from 'zod'

import { createServerApp } from '../app'
import { AppModule } from '../app.module'
import { createDb, setDataSource, setDb } from '../db'

/** 用内存 PGlite 跑真实迁移，覆盖 dto 校验、service、仓储与错误映射 */
const MIGRATIONS_FOLDER = join(import.meta.dirname, '..', 'db', 'migrations')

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

beforeAll(async () => {
  const db = createDb()
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER })
  setDb(db)
  app = createServerApp(new Container(), TestAppModule).app
})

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
  const response = await postJson('/api/auth/register', { email, password })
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

test('注册返回 201，邮箱被归一，重复注册返回 409', async () => {
  const response = await postJson('/api/auth/register', { email: '  Race@Example.com ', password: 'password123' })
  const body = (await response.json()) as ApiResponse<AuthSession>

  expect(response.status).toBe(201)
  expect(body.code).toBe(0)
  expect(body.data.user.email).toBe('race@example.com')
  expect(body.data.token).toMatch(/^default\.[0-9a-f]{64}$/)

  const duplicated = await postJson('/api/auth/register', { email: 'race@example.com', password: 'password123' })
  expect(duplicated.status).toBe(409)
  await expect(duplicated.json()).resolves.toEqual({ code: 409, message: '该邮箱已注册', data: null })
})

test('注册入参非法时返回 400 与对应文案', async () => {
  const invalidEmail = await postJson('/api/auth/register', { email: 'not-an-email', password: 'password123' })
  expect(invalidEmail.status).toBe(400)
  await expect(invalidEmail.json()).resolves.toEqual({ code: 400, message: '请输入有效的邮箱地址', data: null })

  const shortPassword = await postJson('/api/auth/register', { email: 'short@example.com', password: 'short' })
  expect(shortPassword.status).toBe(400)
  await expect(shortPassword.json()).resolves.toEqual({ code: 400, message: '密码至少 8 位', data: null })

  const longPassword = await postJson('/api/auth/register', {
    email: 'long@example.com',
    password: 'a'.repeat(129),
  })
  expect(longPassword.status).toBe(400)
  await expect(longPassword.json()).resolves.toEqual({ code: 400, message: '密码最多 128 位', data: null })
})

test('登录态：me 需要 token，logout 后失效', async () => {
  const session = await register('session@example.com')

  const unauthorized = await app.request('/api/auth/me')
  expect(unauthorized.status).toBe(401)
  await expect(unauthorized.json()).resolves.toEqual({ code: 401, message: '请先登录', data: null })

  const me = await app.request('/api/auth/me', { headers: { authorization: `Bearer ${session.token}` } })
  expect(me.status).toBe(200)
  await expect(me.json()).resolves.toEqual({
    code: 0,
    message: 'ok',
    data: { id: session.user.id, email: 'session@example.com' },
  })

  const logout = await postJson('/api/auth/logout', {}, session.token)
  expect(logout.status).toBe(200)
  await expect(logout.json()).resolves.toEqual({ code: 0, message: 'ok', data: { ok: true } })

  const afterLogout = await app.request('/api/auth/me', { headers: { authorization: `Bearer ${session.token}` } })
  expect(afterLogout.status).toBe(401)
  await expect(afterLogout.json()).resolves.toEqual({ code: 401, message: '登录状态已失效，请重新登录', data: null })
})

test('登录密码错误返回 401，成功后拿到新会话', async () => {
  await register('login@example.com')

  const wrong = await postJson('/api/auth/login', { email: 'login@example.com', password: 'wrong-password' })
  expect(wrong.status).toBe(401)
  await expect(wrong.json()).resolves.toEqual({ code: 401, message: '邮箱或密码错误', data: null })

  const success = await postJson('/api/auth/login', { email: 'Login@Example.com', password: 'password123' })
  expect(success.status).toBe(200)
  await expect(success.json()).resolves.toMatchObject({ code: 0, data: { user: { email: 'login@example.com' } } })
})

test('GET /api/admin/stats 需要登录，携带有效会话后读取迁移种入的概览数据', async () => {
  const anonymous = await app.request('/api/admin/stats')
  expect(anonymous.status).toBe(401)
  await expect(anonymous.json()).resolves.toEqual({ code: 401, message: '请先登录', data: null })

  const session = await register('admin@example.com')
  const response = await app.request('/api/admin/stats', {
    headers: { authorization: `Bearer ${session.token}` },
  })

  expect(response.status).toBe(200)
  await expect(response.json()).resolves.toEqual({
    code: 0,
    message: 'ok',
    data: { users: 128, forms: 36, submissions: 12048 },
  })
})

test('默认数据源上的伪造或失效 token 同样返回 401', async () => {
  const response = await app.request('/api/auth/me', {
    headers: { authorization: `Bearer default.${'0'.repeat(64)}` },
  })

  expect(response.status).toBe(401)
  await expect(response.json()).resolves.toEqual({ code: 401, message: '登录状态已失效，请重新登录', data: null })
})

test('数据源由会话 token 绑定，非默认数据源需要有效会话', async () => {
  const tenantDb = createDb()
  await migrate(tenantDb, { migrationsFolder: MIGRATIONS_FOLDER })
  setDataSource('tenant-a', tenantDb)

  try {
    const defaultSession = await register('default-cross@example.com')

    const tenantRegister = await app.request('/api/auth/register', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-data-source-id': 'tenant-a',
      },
      body: JSON.stringify({ email: 'tenant@example.com', password: 'password123' }),
    })

    expect(tenantRegister.status).toBe(201)
    const tenantBody = (await tenantRegister.json()) as ApiResponse<AuthSession>
    expect(tenantBody.data.token).toMatch(/^tenant-a\.[0-9a-f]{64}$/)

    // 默认数据源看不到租户数据，登录失败
    const defaultLogin = await postJson('/api/auth/login', {
      email: 'tenant@example.com',
      password: 'password123',
    })
    expect(defaultLogin.status).toBe(401)

    // 租户 token 自带数据源绑定，无需再传请求头
    const tenantMe = await app.request('/api/auth/me', {
      headers: { authorization: `Bearer ${tenantBody.data.token}` },
    })
    expect(tenantMe.status).toBe(200)
    await expect(tenantMe.json()).resolves.toEqual({
      code: 0,
      message: 'ok',
      data: { id: tenantBody.data.user.id, email: 'tenant@example.com' },
    })

    // 请求头与会话绑定的数据源不一致时拒绝访问
    const mismatched = await app.request('/api/auth/me', {
      headers: {
        authorization: `Bearer ${defaultSession.token}`,
        'x-data-source-id': 'tenant-a',
      },
    })
    expect(mismatched.status).toBe(401)
    await expect(mismatched.json()).resolves.toEqual({
      code: 401,
      message: '数据源标识与登录会话不一致',
      data: null,
    })

    // 仅伪造租户前缀的 token 会因租户库中会话校验失败被拒绝
    const forged = await app.request('/api/admin/stats', {
      headers: {
        authorization: `Bearer tenant-a.${'0'.repeat(64)}`,
      },
    })
    expect(forged.status).toBe(401)
    await expect(forged.json()).resolves.toEqual({
      code: 401,
      message: '登录状态已失效，请重新登录',
      data: null,
    })

    // 未登录不能通过请求头访问非默认数据源
    const anonymousStats = await app.request('/api/admin/stats', {
      headers: { 'x-data-source-id': 'tenant-a' },
    })
    expect(anonymousStats.status).toBe(401)
    await expect(anonymousStats.json()).resolves.toEqual({
      code: 401,
      message: '访问该数据源需要登录',
      data: null,
    })

    // 每个数据源独立跑迁移，租户会话可读取租户统计
    const tenantStats = await app.request('/api/admin/stats', {
      headers: { authorization: `Bearer ${tenantBody.data.token}` },
    })
    expect(tenantStats.status).toBe(200)
    await expect(tenantStats.json()).resolves.toMatchObject({ data: { users: 128 } })
  } finally {
    setDataSource('tenant-a', null)
    await tenantDb.$client.close()
  }
})

test('非法数据源标识返回 400 统一信封', async () => {
  const response = await app.request('/api/hello', {
    headers: { 'x-data-source-id': '../tenant-a' },
  })

  expect(response.status).toBe(400)
  await expect(response.json()).resolves.toEqual({
    code: 400,
    message: '数据源标识不合法：仅支持字母、数字、下划线和连字符，最长 64 位',
    data: null,
  })
})

test('未登记的数据源请求头返回 401，避免用状态码探测租户是否存在', async () => {
  const response = await app.request('/api/auth/login', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-data-source-id': 'tenant-unknown',
    },
    body: JSON.stringify({ email: 'nobody@example.com', password: 'password123' }),
  })

  expect(response.status).toBe(401)
  await expect(response.json()).resolves.toEqual({
    code: 401,
    message: '数据源不存在或未启用',
    data: null,
  })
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
