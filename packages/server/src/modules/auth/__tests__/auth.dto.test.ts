import { loginDto, registerDto, updatePasswordDto, updateProfileDto } from '../auth.dto'

test('register 归一邮箱与用户名：去空格并转小写', () => {
  const result = registerDto.parse({
    username: '  User  ',
    email: '  User@Example.com ',
    password: 'password123',
  })

  expect(result.username).toBe('User')
  expect(result.email).toBe('user@example.com')
})

test('register 拒绝非法邮箱与过短密码', () => {
  const invalidUsername = registerDto.safeParse({ username: '   ', email: 'user@example.com', password: 'password123' })
  const invalidEmail = registerDto.safeParse({
    username: 'tester',
    email: 'not-an-email',
    password: 'password123',
  })
  const shortPassword = registerDto.safeParse({ username: 'tester', email: 'user@example.com', password: 'short' })
  const empty = registerDto.safeParse({})

  expect(invalidUsername.success).toBe(false)
  expect(invalidUsername.error?.issues[0]?.message).toBe('请输入用户名')
  expect(invalidEmail.success).toBe(false)
  expect(invalidEmail.error?.issues[0]?.message).toBe('请输入有效的邮箱地址')
  expect(shortPassword.error?.issues[0]?.message).toBe('密码至少 8 位')
  expect(empty.error?.issues[0]?.message).toBe('请输入用户名')
})

test('updateProfile 至少需要提供一个字段，并校验头像格式', () => {
  expect(updateProfileDto.safeParse({}).success).toBe(false)
  expect(updateProfileDto.safeParse({ username: '新名字' }).success).toBe(true)
  expect(updateProfileDto.safeParse({ avatar: '' }).success).toBe(true)
  expect(updateProfileDto.safeParse({ avatar: 'data:image/png;base64,AAAA' }).success).toBe(true)
  expect(updateProfileDto.safeParse({ avatar: 'javascript:alert(1)' }).success).toBe(false)
})

test('updatePassword 校验当前密码与新密码长度', () => {
  expect(updatePasswordDto.safeParse({ currentPassword: 'old-password', newPassword: 'new-password' }).success).toBe(
    true
  )
  expect(updatePasswordDto.safeParse({ currentPassword: '', newPassword: 'new-password' }).success).toBe(false)
  expect(updatePasswordDto.safeParse({ currentPassword: 'old-password', newPassword: 'short' }).success).toBe(false)
})

test('login 只做归一，不校验格式，任何输入都能通过 dto', () => {
  expect(loginDto.parse({ email: ' User@Example.com ', password: 'x' })).toEqual({
    email: 'user@example.com',
    password: 'x',
  })
  expect(loginDto.parse({ email: 'not-an-email' })).toEqual({ email: 'not-an-email', password: '' })
  expect(loginDto.parse(null)).toEqual({ email: '', password: '' })
})
