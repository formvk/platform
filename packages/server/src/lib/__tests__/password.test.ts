import { expect, test } from 'vite-plus/test'

import { hashPassword, verifyPassword } from '../password'

test('哈希结果符合存储格式，且可用原密码校验', async () => {
  const stored = await hashPassword('password123')

  expect(stored.startsWith('pbkdf2$120000$')).toBe(true)
  await expect(verifyPassword('password123', stored)).resolves.toBe(true)
  await expect(verifyPassword('password124', stored)).resolves.toBe(false)
})

test('非法存储串直接判定校验失败', async () => {
  await expect(verifyPassword('password123', 'plain-text')).resolves.toBe(false)
  await expect(verifyPassword('password123', 'pbkdf2$0$abcd$abcd')).resolves.toBe(false)
  await expect(verifyPassword('password123', 'pbkdf2$120000$zzzz$zzzz')).resolves.toBe(false)
})
