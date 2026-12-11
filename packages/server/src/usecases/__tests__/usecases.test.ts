import { expect, test } from 'vite-plus/test'

import { createGetAdminSummary } from '../get-admin-summary'
import { createGetGreeting } from '../get-greeting'

test('createGetGreeting 使用注入的时钟生成时间', () => {
  const getGreeting = createGetGreeting({
    now: () => new Date('2026-01-01T00:00:00.000Z'),
  })

  expect(getGreeting()).toEqual({
    message: 'Hello from NestJS',
    time: '2026-01-01T00:00:00.000Z',
  })
})

test('createGetAdminSummary 从统计仓储读取概览', async () => {
  const summary = { users: 1, forms: 2, submissions: 3 }
  const getAdminSummary = createGetAdminSummary({
    getSummary: () => Promise.resolve(summary),
  })

  await expect(getAdminSummary()).resolves.toBe(summary)
})
