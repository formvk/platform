import { SESSION_STORE, USER_STORE, readAll, readOne, remove, write } from '@platform/shared'
import type { AuthCredentials, AuthSession, AuthUser } from '@platform/types'

import type { MockRoutes } from '../request'

/** mock 用户记录，只在 mock 内部使用 */
interface MockUser {
  id: number
  email: string
  passwordHash: string
  createdAt: string
}

/** mock 会话记录，字段与后端 session 表一致 */
interface MockSession {
  token: string
  userId: number
  expiresAt: string
}

/** 会话有效期与后端一致：7 天 */
const SESSION_TTL = 7 * 24 * 60 * 60 * 1000

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const MIN_PASSWORD_LENGTH = 8

/** 账号域 mock：校验规则与错误文案对齐真实接口，数据落在 IndexedDB */
export const authMockRoutes: MockRoutes = {
  'POST /auth/register': request => register(readCredentials(request.data)),
  'POST /auth/login': request => login(readCredentials(request.data)),
  'GET /auth/me': request => currentUser(readBearerToken(request.headers.authorization)),
  'POST /auth/logout': request => logout(readBearerToken(request.headers.authorization)),
}

async function register(credentials: AuthCredentials): Promise<AuthSession> {
  const email = credentials.email.trim().toLowerCase()

  if (!EMAIL_PATTERN.test(email)) {
    throw new Error('请输入有效的邮箱地址')
  }

  if (credentials.password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`密码至少 ${MIN_PASSWORD_LENGTH} 位`)
  }

  const users = await readAll<MockUser>(USER_STORE)

  if (users.some(user => user.email === email)) {
    throw new Error('该邮箱已注册')
  }

  const id = Number(
    await write(USER_STORE, {
      email,
      passwordHash: await hashPassword(email, credentials.password),
      createdAt: new Date().toISOString(),
    })
  )

  return issueSession({ id, email })
}

async function login(credentials: AuthCredentials): Promise<AuthSession> {
  const email = credentials.email.trim().toLowerCase()
  const user = (await readAll<MockUser>(USER_STORE)).find(item => item.email === email)

  if (!user || user.passwordHash !== (await hashPassword(email, credentials.password))) {
    throw new Error('邮箱或密码错误')
  }

  return issueSession({ id: user.id, email: user.email })
}

async function currentUser(token: string | undefined): Promise<AuthUser> {
  if (!token) {
    throw new Error('请先登录')
  }

  const session = await readOne<MockSession>(SESSION_STORE, token)
  const expired = session ? Date.parse(session.expiresAt) <= Date.now() : true

  if (!session || expired) {
    throw new Error('登录状态已失效，请重新登录')
  }

  const user = (await readAll<MockUser>(USER_STORE)).find(item => item.id === session.userId)

  if (!user) {
    throw new Error('登录状态已失效，请重新登录')
  }

  return { id: user.id, email: user.email }
}

async function logout(token: string | undefined): Promise<{ ok: boolean }> {
  if (token) {
    await remove(SESSION_STORE, token)
  }

  return { ok: true }
}

async function issueSession(user: AuthUser): Promise<AuthSession> {
  const token = crypto.randomUUID()
  const expiresAt = new Date(Date.now() + SESSION_TTL).toISOString()

  await write(SESSION_STORE, { token, userId: user.id, expiresAt })

  return { token, expiresAt, user }
}

/** mock 只用于本地演示，用 SHA-256(email + 密码) 代替真实 PBKDF2，避免明文落库 */
async function hashPassword(email: string, password: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${email}:${password}`))

  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

/** 请求体缺失字段用空串交给校验报错，与后端 readCredentials 一致 */
function readCredentials(data: unknown): AuthCredentials {
  const record = typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {}

  return {
    email: typeof record.email === 'string' ? record.email : '',
    password: typeof record.password === 'string' ? record.password : '',
  }
}

function readBearerToken(authorization: string | undefined): string | undefined {
  if (!authorization) {
    return undefined
  }

  const [scheme, token] = authorization.split(' ')
  return scheme.toLowerCase() === 'bearer' && token ? token : undefined
}
