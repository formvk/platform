import { join } from 'node:path'

import type { ApiResponse, AuthSession } from '@platform/types'
import { migrate } from 'drizzle-orm/pglite/migrator'
import type { Hono } from 'hono'

import { createServerApp } from '../app'
import { createDb, setDb } from '../db'
import type { AuthEnv } from '../middleware/auth'

/** 用内存 PGlite 跑真实迁移，覆盖 dto 校验、service、仓储与错误映射 */
const MIGRATIONS_FOLDER = join(import.meta.dirname, '..', 'db', 'migrations')

let app: Hono<AuthEnv>

beforeAll(async () => {
  const db = createDb()
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER })
  setDb(db)
  app = createServerApp()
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
  expect(body.data.token).toHaveLength(64)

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

test('GET /api/admin/stats 读取迁移种入的概览数据', async () => {
  const response = await app.request('/api/admin/stats')

  expect(response.status).toBe(200)
  await expect(response.json()).resolves.toEqual({
    code: 0,
    message: 'ok',
    data: { users: 128, forms: 36, submissions: 12048 },
  })
})
