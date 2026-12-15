import { expect, test } from 'vite-plus/test'

import { buildQuery, joinURL, resolveRouterBase } from '../src/index.ts'

test('joinURL 拼接 base 与 path', () => {
  expect(joinURL('/api', 'hello')).toBe('/api/hello')
  expect(joinURL('/api/', '/hello')).toBe('/api/hello')
  expect(joinURL('https://example.com/api', 'hello')).toBe('https://example.com/api/hello')
})

test('joinURL 保留绝对地址与空值', () => {
  expect(joinURL('/api', 'https://cdn.example.com/x')).toBe('https://cdn.example.com/x')
  expect(joinURL('/api', '')).toBe('/api')
  expect(joinURL('', 'hello')).toBe('hello')
})

test('buildQuery 忽略空值并编码参数', () => {
  expect(buildQuery({ page: 1, keyword: 'a b', empty: null, missing: undefined })).toBe('?page=1&keyword=a+b')
  expect(buildQuery({})).toBe('')
})

test('resolveRouterBase 命中自身 base 时用自身 base', () => {
  expect(resolveRouterBase('/platform/pc/', '/platform/', '/platform/pc')).toBe('/platform/pc/')
  expect(resolveRouterBase('/platform/pc/', '/platform/', '/platform/pc/settings')).toBe('/platform/pc/')
  expect(resolveRouterBase('/platform/admin/pc/', '/platform/admin/', '/platform/admin/pc/settings')).toBe(
    '/platform/admin/pc/'
  )
})

test('resolveRouterBase 未命中自身 base 时退回归属的聚合前缀', () => {
  expect(resolveRouterBase('/platform/pc/', '/platform/', '/platform/settings')).toBe('/platform/')
  expect(resolveRouterBase('/platform/m/', '/platform/', '/platform')).toBe('/platform/')
  expect(resolveRouterBase('/platform/admin/m/', '/platform/admin/', '/platform/admin/users')).toBe('/platform/admin/')
})

test('resolveRouterBase 不把相似前缀当成同一路径段', () => {
  expect(resolveRouterBase('/platform/pc/', '/platform/', '/platform/pc-other')).toBe('/platform/')
})
