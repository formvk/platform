import { resolveLocalRequestUrl } from '../request-url'

test('resolveLocalRequestUrl 拼回 baseURL 并保留 query 参数', () => {
  expect(resolveLocalRequestUrl({ baseURL: '/platform/api', url: '/hello', params: { page: 2, keyword: 'a b' } })).toBe(
    '/api/hello?page=2&keyword=a+b'
  )
  expect(resolveLocalRequestUrl({ baseURL: '/platform/api', url: '/auth/login' })).toBe('/api/auth/login')
})
