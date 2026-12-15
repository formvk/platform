import { expect, test } from 'vite-plus/test'

import type { SessionRecord, SessionRepository } from '../../ports/session-repository'
import type { UserRecord, UserRepository } from '../../ports/user-repository'
import { createGetCurrentUser } from '../get-current-user'
import { createLoginUser } from '../login-user'
import { createLogoutUser } from '../logout-user'
import { createRegisterUser } from '../register-user'

interface MemoryState {
  users: UserRecord[]
  sessions: SessionRecord[]
}

function createDeps() {
  const state: MemoryState = { users: [], sessions: [] }
  /** 测试里可直接改 current 模拟时间流逝 */
  const time = { current: new Date('2026-01-01T00:00:00.000Z') }
  let nextUserId = 1
  let nextToken = 1

  const users: UserRepository = {
    async findById(id) {
      return state.users.find(user => user.id === id)
    },
    async findByEmail(email) {
      return state.users.find(user => user.email === email)
    },
    async create(input) {
      const user: UserRecord = { id: nextUserId, ...input }
      nextUserId += 1
      state.users.push(user)
      return user
    },
  }

  const sessions: SessionRepository = {
    async create(session) {
      state.sessions.push(session)
    },
    async findValid(token, now) {
      return state.sessions.find(session => session.token === token && session.expiresAt > now)
    },
    async deleteByToken(token) {
      const index = state.sessions.findIndex(session => session.token === token)
      if (index >= 0) {
        state.sessions.splice(index, 1)
      }
    },
  }

  const clock = { now: () => time.current }
  const createToken = () => `token-${nextToken++}`
  const deps = { users, sessions, clock, createToken }

  return {
    state,
    time,
    register: createRegisterUser(deps),
    login: createLoginUser(deps),
    getCurrentUser: createGetCurrentUser({ users, sessions, clock }),
    logout: createLogoutUser(sessions),
  }
}

test('register 归一邮箱、哈希密码并签发会话', async () => {
  const { state, register } = createDeps()

  const session = await register({ email: '  User@Example.com ', password: 'password123' })

  expect(session.user).toEqual({ id: 1, email: 'user@example.com' })
  expect(session.token).toBe('token-1')
  expect(session.expiresAt).toBe('2026-01-08T00:00:00.000Z')
  expect(state.users[0].passwordHash.startsWith('pbkdf2$')).toBe(true)
  expect(state.sessions).toHaveLength(1)
})

test('register 拒绝重复邮箱、非法邮箱和过短密码', async () => {
  const { register } = createDeps()
  await register({ email: 'user@example.com', password: 'password123' })

  await expect(register({ email: 'USER@example.com', password: 'password123' })).rejects.toMatchObject({
    code: 'EMAIL_TAKEN',
  })
  await expect(register({ email: 'not-an-email', password: 'password123' })).rejects.toMatchObject({
    code: 'INVALID_INPUT',
  })
  await expect(register({ email: 'other@example.com', password: 'short' })).rejects.toMatchObject({
    code: 'INVALID_INPUT',
  })
})

test('login 校验密码，成功后签发新的会话', async () => {
  const { register, login } = createDeps()
  await register({ email: 'user@example.com', password: 'password123' })

  await expect(login({ email: 'user@example.com', password: 'wrong-password' })).rejects.toMatchObject({
    code: 'INVALID_CREDENTIALS',
  })
  await expect(login({ email: 'nobody@example.com', password: 'password123' })).rejects.toMatchObject({
    code: 'INVALID_CREDENTIALS',
  })

  const session = await login({ email: 'User@Example.com', password: 'password123' })
  expect(session.user.email).toBe('user@example.com')
  expect(session.token).toBe('token-2')
})

test('getCurrentUser 校验 token 有效期，logout 后会话失效', async () => {
  const { register, getCurrentUser, logout } = createDeps()
  const session = await register({ email: 'user@example.com', password: 'password123' })

  await expect(getCurrentUser(session.token)).resolves.toEqual({ id: 1, email: 'user@example.com' })
  await expect(getCurrentUser(undefined)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  await expect(getCurrentUser('missing-token')).rejects.toMatchObject({ code: 'UNAUTHORIZED' })

  await logout(session.token)
  await expect(getCurrentUser(session.token)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
})

test('getCurrentUser 拒绝已过期的会话', async () => {
  const { time, register, getCurrentUser } = createDeps()
  const session = await register({ email: 'user@example.com', password: 'password123' })

  time.current = new Date('2026-01-09T00:00:00.000Z')
  await expect(getCurrentUser(session.token)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
})
