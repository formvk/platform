import { expect, test } from 'vite-plus/test'

import { hashPassword, verifyPassword } from '../password'

test('hashPassword 每次使用不同盐，且可用 verifyPassword 校验', async () => {
  const first = await hashPassword('password123')
  const second = await hashPassword('password123')

  expect(first.startsWith('pbkdf2$')).toBe(true)
  expect(first).not.toBe(second)
  await expect(verifyPassword('password123', first)).resolves.toBe(true)
  await expect(verifyPassword('password123', second)).resolves.toBe(true)
  await expect(verifyPassword('wrong-password', first)).resolves.toBe(false)
})

test('verifyPassword 对格式非法的哈希返回 false', async () => {
  await expect(verifyPassword('password123', 'plain-text')).resolves.toBe(false)
  await expect(verifyPassword('password123', 'pbkdf2$0$abcd$ef01')).resolves.toBe(false)
  await expect(verifyPassword('password123', 'pbkdf2$120000$zz$ef01')).resolves.toBe(false)
})
