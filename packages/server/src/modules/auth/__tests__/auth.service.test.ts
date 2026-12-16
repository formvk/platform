import { expect, test } from 'vite-plus/test'

import type { AuthRepository, SessionRecord, UserRecord } from '../auth.repository'
import { createAuthService } from '../auth.service'

interface MemoryState {
  users: UserRecord[]
  sessions: SessionRecord[]
}

/** service 只依赖 repository 接口，这里用内存实现隔离数据库 */
function createDeps() {
  const state: MemoryState = { users: [], sessions: [] }
  /** 测试里可直接改 current 模拟时间流逝 */
  const time = { current: new Date('2026-01-01T00:00:00.000Z') }
  let nextUserId = 1
  let nextToken = 1

  const repository: AuthRepository = {
    async findUserById(id) {
      return state.users.find(user => user.id === id)
    },
    async findUserByEmail(email) {
      return state.users.find(user => user.email === email)
    },
    async createUser(input) {
      const user: UserRecord = { id: nextUserId, ...input }
      nextUserId += 1
      state.users.push(user)
      return user
    },
    async createSession(session) {
      state.sessions.push(session)
    },
    async findValidSession(token, now) {
      return state.sessions.find(session => session.token === token && session.expiresAt > now)
    },
    async deleteSession(token) {
      const index = state.sessions.findIndex(session => session.token === token)
      if (index >= 0) {
        state.sessions.splice(index, 1)
      }
    },
  }

  const service = createAuthService({
    repository,
    clock: { now: () => time.current },
    createToken: () => `token-${nextToken++}`,
  })

  return { state, time, service }
}

test('register 哈希密码并签发 7 天会话', async () => {
  const { state, service } = createDeps()

  const session = await service.register({ email: 'user@example.com', password: 'password123' })

  expect(session.user).toEqual({ id: 1, email: 'user@example.com' })
  expect(session.token).toBe('token-1')
  expect(session.expiresAt).toBe('2026-01-08T00:00:00.000Z')
  expect(state.users[0]?.passwordHash.startsWith('pbkdf2$')).toBe(true)
  expect(state.sessions).toHaveLength(1)
})

test('register 拒绝重复邮箱', async () => {
  const { service } = createDeps()
  await service.register({ email: 'user@example.com', password: 'password123' })

  await expect(service.register({ email: 'user@example.com', password: 'password123' })).rejects.toMatchObject({
    code: 'CONFLICT',
    message: '该邮箱已注册',
  })
})

test('login 校验密码，成功后签发新的会话', async () => {
  const { service } = createDeps()
  await service.register({ email: 'user@example.com', password: 'password123' })

  await expect(service.login({ email: 'user@example.com', password: 'wrong-password' })).rejects.toMatchObject({
    code: 'UNAUTHORIZED',
  })
  await expect(service.login({ email: 'nobody@example.com', password: 'password123' })).rejects.toMatchObject({
    code: 'UNAUTHORIZED',
  })

  const session = await service.login({ email: 'user@example.com', password: 'password123' })

  expect(session.user.email).toBe('user@example.com')
  expect(session.token).toBe('token-2')
})

test('getCurrentUser 校验 token，logout 后会话立即失效', async () => {
  const { service } = createDeps()
  const session = await service.register({ email: 'user@example.com', password: 'password123' })

  await expect(service.getCurrentUser(session.token)).resolves.toEqual({ id: 1, email: 'user@example.com' })
  await expect(service.getCurrentUser(undefined)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  await expect(service.getCurrentUser('missing-token')).rejects.toMatchObject({ code: 'UNAUTHORIZED' })

  await service.logout(session.token)

  await expect(service.getCurrentUser(session.token)).rejects.toMatchObject({
    message: '登录状态已失效，请重新登录',
  })
})

test('getCurrentUser 拒绝已过期的会话', async () => {
  const { time, service } = createDeps()
  const session = await service.register({ email: 'user@example.com', password: 'password123' })

  time.current = new Date('2026-01-09T00:00:00.000Z')

  await expect(service.getCurrentUser(session.token)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
})
