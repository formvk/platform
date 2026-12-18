import {
  buildQuery,
  joinURL,
  resolveRedirectPath,
  resolveRouterBase,
  resolveSharedPath,
  stripRouterBase,
  withRedirect,
} from '../index'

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

test('stripRouterBase 去掉 basename 得到 router 内部路径', () => {
  expect(stripRouterBase('/platform/pc/settings', '/platform/pc/')).toBe('/settings')
  expect(stripRouterBase('/platform/settings', '/platform/')).toBe('/settings')
  expect(stripRouterBase('/platform/', '/platform/')).toBe('/')
  expect(stripRouterBase('/platform/pc', '/platform/pc/')).toBe('/')
  expect(stripRouterBase('/platform/pc-other', '/platform/pc/')).toBe('/platform/pc-other')
})

test('resolveRedirectPath 只允许站内路径，并拒绝登录 / 注册页与外部地址', () => {
  expect(resolveRedirectPath('/settings?tab=1')).toBe('/settings?tab=1')
  expect(resolveRedirectPath(' /settings#section ')).toBe('/settings#section')
  expect(resolveRedirectPath(undefined)).toBe('/')
  expect(resolveRedirectPath('')).toBe('/')
  expect(resolveRedirectPath('https://evil.com')).toBe('/')
  expect(resolveRedirectPath('//evil.com')).toBe('/')
  expect(resolveRedirectPath('/\\evil.com')).toBe('/')
  expect(resolveRedirectPath('/login?redirect=/settings')).toBe('/')
  expect(resolveRedirectPath('/register')).toBe('/')
})

test('resolveSharedPath 只允许站内路径，并拒绝登录 / 注册 / shared 页与外部地址', () => {
  expect(resolveSharedPath('/settings?tab=1')).toBe('/settings?tab=1')
  expect(resolveSharedPath(undefined)).toBe('/')
  expect(resolveSharedPath('https://evil.com')).toBe('/')
  expect(resolveSharedPath('//evil.com')).toBe('/')
  expect(resolveSharedPath('/\\evil.com')).toBe('/')
  expect(resolveSharedPath('/login')).toBe('/')
  expect(resolveSharedPath('/register')).toBe('/')
  expect(resolveSharedPath('/shared?workspaceId=ws_1')).toBe('/')
})

test('withRedirect 附加 redirect 参数，根路径不附加', () => {
  expect(withRedirect('/register', '/settings?tab=1')).toBe('/register?redirect=%2Fsettings%3Ftab%3D1')
  expect(withRedirect('/login', '/')).toBe('/login')
  expect(withRedirect('/login', '')).toBe('/login')
})
