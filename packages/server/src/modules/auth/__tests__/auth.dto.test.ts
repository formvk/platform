import { expect, test } from 'vite-plus/test'

import { loginDto, registerDto } from '../auth.dto'

test('register 归一邮箱：去空格并转小写', () => {
  const result = registerDto.parse({ email: '  User@Example.com ', password: 'password123' })

  expect(result.email).toBe('user@example.com')
})

test('register 拒绝非法邮箱与过短密码', () => {
  const invalidEmail = registerDto.safeParse({ email: 'not-an-email', password: 'password123' })
  const shortPassword = registerDto.safeParse({ email: 'user@example.com', password: 'short' })
  const empty = registerDto.safeParse({})

  expect(invalidEmail.success).toBe(false)
  expect(invalidEmail.error?.issues[0]?.message).toBe('请输入有效的邮箱地址')
  expect(shortPassword.error?.issues[0]?.message).toBe('密码至少 8 位')
  expect(empty.error?.issues[0]?.message).toBe('请输入有效的邮箱地址')
})

test('login 只做归一，不校验格式，任何输入都能通过 dto', () => {
  expect(loginDto.parse({ email: ' User@Example.com ', password: 'x' })).toEqual({
    email: 'user@example.com',
    password: 'x',
  })
  expect(loginDto.parse({ email: 'not-an-email' })).toEqual({ email: 'not-an-email', password: '' })
  expect(loginDto.parse(null)).toEqual({ email: '', password: '' })
})
