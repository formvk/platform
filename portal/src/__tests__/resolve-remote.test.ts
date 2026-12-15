import { expect, test } from 'vite-plus/test'

import { resolveRemote } from '../resolve-remote'

test('具体端路径按段边界命中', () => {
  expect(resolveRemote('/platform/pc', false)).toBe('pc')
  expect(resolveRemote('/platform/pc/settings', false)).toBe('pc')
  expect(resolveRemote('/platform/pc/', false)).toBe('pc')
  expect(resolveRemote('/platform/m/detail', true)).toBe('m')
  expect(resolveRemote('/platform/admin/pc/users', false)).toBe('admin')
  expect(resolveRemote('/platform/admin/m/list', true)).toBe('adminM')
})

test('聚合入口按设备选择端', () => {
  expect(resolveRemote('/platform', false)).toBe('pc')
  expect(resolveRemote('/platform/', true)).toBe('m')
  expect(resolveRemote('/platform/admin', false)).toBe('admin')
  expect(resolveRemote('/platform/admin/', true)).toBe('adminM')
})

test('未命中具体端的 /platform 子路径按设备选择，不改写 URL', () => {
  expect(resolveRemote('/platform/settings', false)).toBe('pc')
  expect(resolveRemote('/platform/settings/detail', true)).toBe('m')
  expect(resolveRemote('/platform/admin/users', false)).toBe('admin')
  expect(resolveRemote('/platform/admin/users', true)).toBe('adminM')
})

test('前缀相似但不在同一路径段时按聚合路径处理', () => {
  expect(resolveRemote('/platform/pc-other', false)).toBe('pc')
  expect(resolveRemote('/platform/pc-other', true)).toBe('m')
  expect(resolveRemote('/platform/admin/mmm', false)).toBe('admin')
  expect(resolveRemote('/platform/admin/mmm', true)).toBe('adminM')
})

test('入口命名空间外按设备兜底', () => {
  expect(resolveRemote('/', false)).toBe('pc')
  expect(resolveRemote('/other', true)).toBe('m')
})
