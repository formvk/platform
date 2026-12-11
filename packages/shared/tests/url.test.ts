import { expect, test } from 'vite-plus/test'

import { buildQuery, joinURL } from '../src/index.ts'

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
