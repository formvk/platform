import type { ApiResponse } from '@platform/types'
import { AxiosError, AxiosHeaders } from 'axios'
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig, ResponseType } from 'axios'

import { createAppRequest } from '../app-request'
import { ApiError, createRequest, planRequest, readEnvelope, resolveUrl, toApiError, unwrapResponse } from '../request'

function createConfig(responseType?: ResponseType): InternalAxiosRequestConfig {
  return { headers: new AxiosHeaders(), responseType }
}

function createResponse(data: unknown, responseType?: ResponseType, status = 200): AxiosResponse<unknown> {
  return { data, status, statusText: 'OK', headers: {}, config: createConfig(responseType) }
}

test('resolveUrl 替换占位符并从剩余参数里删掉已用字段', () => {
  expect(resolveUrl('/api/user/:id/:name', { id: 1, name: '张 三', page: 2 })).toEqual({
    url: `/api/user/1/${encodeURIComponent('张 三')}`,
    rest: { page: 2 },
  })
  expect(resolveUrl('/api/hello', { page: 2 })).toEqual({ url: '/api/hello', rest: { page: 2 } })
  expect(resolveUrl('/api/hello', undefined)).toEqual({ url: '/api/hello', rest: undefined })
})

test('resolveUrl 缺值或类型不合法时抛错', () => {
  expect(() => resolveUrl('/api/user/:id', {})).toThrow('url 占位符缺少参数：id')
  expect(() => resolveUrl('/api/user/:id', undefined)).toThrow('url 占位符缺少参数：id')
  expect(resolveUrl('/api/user/:id', { id: true }).url).toBe('/api/user/true')
  expect(() => resolveUrl('/api/user/:id', { id: { nested: 1 } })).toThrow('url 占位符参数类型不合法：id')
})

test('planRequest 对 GET / DELETE 走 query，对 POST / PUT 走请求体', () => {
  expect(planRequest('get', '/api/user/:id/:name', { id: 1, name: 'jack', page: 2 })).toEqual({
    url: '/api/user/1/jack',
    params: { page: 2 },
  })
  expect(planRequest('delete', '/api/user/:id', { id: 2, force: true })).toEqual({
    url: '/api/user/2',
    params: { force: true },
  })
  expect(planRequest('post', '/api/user/:id', { id: 3, name: 'jack' })).toEqual({
    url: '/api/user/3',
    data: { name: 'jack' },
  })
  expect(planRequest('put', '/api/user/:id', { id: 4, name: 'rose' })).toEqual({
    url: '/api/user/4',
    data: { name: 'rose' },
  })
})

test('planRequest 对非对象请求体原样传递，无占位符时也允许无入参', () => {
  expect(planRequest('post', '/api/upload', 'raw-body')).toEqual({ url: '/api/upload', data: 'raw-body' })
  expect(planRequest('get', '/api/hello')).toEqual({ url: '/api/hello', params: undefined })
})

test('readEnvelope 只接受完整的 code / message', () => {
  expect(readEnvelope({ code: 0, message: 'ok', data: { id: 1 } })).toEqual({ code: 0, message: 'ok', data: { id: 1 } })
  expect(readEnvelope({ code: 409, message: '该邮箱已注册', data: null })).toEqual({
    code: 409,
    message: '该邮箱已注册',
    data: null,
  })

  expect(readEnvelope(undefined)).toBeUndefined()
  expect(readEnvelope('ok')).toBeUndefined()
  expect(readEnvelope({ message: 'ok' })).toBeUndefined()
  expect(readEnvelope({ code: '0', message: 'ok' })).toBeUndefined()
  expect(readEnvelope({ code: 0, message: 1 })).toBeUndefined()
})

test('unwrapResponse 成功时把 data 换成信封里的业务数据', () => {
  const response = createResponse({ code: 0, message: 'ok', data: { id: 1 } })

  expect(unwrapResponse<{ id: number }>(response).data).toEqual({ id: 1 })
})

test('unwrapResponse 业务错误抛 ApiError，并保留 response / config 与 onError 提示', () => {
  const messages: string[] = []
  const body: ApiResponse<null> = { code: 409, message: '该邮箱已注册', data: null }
  const response = createResponse(body)

  const failure = (() => {
    try {
      unwrapResponse(response, message => messages.push(message))
      return undefined
    } catch (error) {
      return error
    }
  })()

  expect(failure).toBeInstanceOf(ApiError)
  expect(failure).toMatchObject({ status: 409, message: '该邮箱已注册', data: null })
  expect((failure as ApiError).response).toBe(response)
  expect((failure as ApiError).config).toBe(response.config)
  expect(messages).toEqual(['该邮箱已注册'])
})

test('unwrapResponse 遇到非信封响应按协议错误处理', () => {
  expect(() => unwrapResponse(createResponse({ hello: 'world' }))).toThrow('响应格式错误')
  expect(() => unwrapResponse(createResponse(undefined))).toThrow('响应格式错误')
})

test('unwrapResponse 对 text / blob / arraybuffer 响应不做解包', () => {
  const text = createResponse('a,b\n1,2', 'text')
  expect(unwrapResponse<string>(text).data).toBe('a,b\n1,2')

  const binary = createResponse(new ArrayBuffer(2), 'arraybuffer')
  expect(unwrapResponse<ArrayBuffer>(binary).data).toBe(binary.data)
})

test('toApiError 原样返回 ApiError，不会二次包装', () => {
  const error = new ApiError(401, '请先登录')

  expect(toApiError(error)).toBe(error)
})

test('toApiError 把带信封的 AxiosError 转成 ApiError', () => {
  const messages: string[] = []
  const response = createResponse({ code: 401, message: '请先登录', data: null }, undefined, 401)
  const axiosError = new AxiosError(
    'Request failed with status code 401',
    'ERR_BAD_REQUEST',
    response.config,
    undefined,
    response
  )

  const failure = toApiError(axiosError, message => messages.push(message))

  expect(failure).toBeInstanceOf(ApiError)
  expect(failure).toMatchObject({ status: 401, message: '请先登录' })
  expect((failure as ApiError).response).toBe(response)
  expect(messages).toEqual(['请先登录'])
})

test('toApiError 保留没有信封的 AxiosError，普通 Error 包装成协议错误', () => {
  const axiosError = new AxiosError('Network Error', 'ERR_NETWORK')
  expect(toApiError(axiosError)).toBe(axiosError)

  expect(toApiError(new SyntaxError('Unexpected token'))).toMatchObject({
    name: 'ApiError',
    status: -1,
    message: 'Unexpected token',
  })
  expect(toApiError('oops')).toBe('oops')
})

test('createRequest 返回带 createXxx 方法的 axios 实例', () => {
  const request = createRequest({ baseURL: 'http://127.0.0.1:1' })

  expect(request.defaults.baseURL).toBe('http://127.0.0.1:1')
  for (const method of ['createGet', 'createPost', 'createPut', 'createPatch', 'createDelete'] as const) {
    expect(typeof request[method]).toBe('function')
  }
})

/** 网络出口是单测里唯一必须替换的依赖：用 adapter 直接喂信封，其余全是真实代码 */
function createTransportAdapter(handler: (config: InternalAxiosRequestConfig) => unknown) {
  const captured: { method?: string; url?: string; params?: unknown; data?: unknown }[] = []

  const adapter: AxiosAdapter = async config => {
    captured.push({ method: config.method, url: config.url, params: config.params, data: config.data })

    return { data: handler(config), status: 200, statusText: 'OK', headers: {}, config }
  }

  return { adapter, captured }
}

test('createGet / createDelete 把占位符填进路径，剩余字段作为 query', async () => {
  const { adapter, captured } = createTransportAdapter(() => ({ code: 0, message: 'ok', data: { ok: true } }))
  const request = createRequest({ baseURL: 'http://local', adapter })

  const get = request.createGet<{ ok: boolean }, { id: number; name: string; page: number }>('/api/user/:id/:name')

  await expect(get({ id: 1, name: 'jack', page: 2 })).resolves.toEqual({ ok: true })
  await expect(request.createDelete('/api/user/:id')({ id: 2, force: true })).resolves.toEqual({ ok: true })

  expect(captured[0]).toMatchObject({ method: 'get', url: '/api/user/1/jack', params: { page: 2 } })
  expect(captured[1]).toMatchObject({ method: 'delete', url: '/api/user/2', params: { force: true } })
})

test('createPost / createPut / createPatch 从 data 取占位符，其余字段仍是请求体', async () => {
  const { adapter, captured } = createTransportAdapter(() => ({ code: 0, message: 'ok', data: null }))
  const request = createRequest({ adapter })

  await request.createPost('/api/user/:id')({ id: 3, name: 'jack' })
  await request.createPut('/api/user/:id')({ id: 4, name: 'rose' })
  await request.createPatch('/api/user/:id')({ id: 5, name: 'lucy' })

  expect(captured[0]).toMatchObject({ method: 'post', url: '/api/user/3' })
  expect(JSON.parse(captured[0]?.data as string)).toEqual({ name: 'jack' })
  expect(captured[1]).toMatchObject({ method: 'put', url: '/api/user/4' })
  expect(JSON.parse(captured[1]?.data as string)).toEqual({ name: 'rose' })
  expect(captured[2]).toMatchObject({ method: 'patch', url: '/api/user/5' })
  expect(JSON.parse(captured[2]?.data as string)).toEqual({ name: 'lucy' })
})

test('createXxx 走的是真实拦截器，业务错误会变成 ApiError', async () => {
  const { adapter } = createTransportAdapter(() => ({ code: 409, message: '该邮箱已注册', data: null }))
  const request = createRequest({ adapter })

  await expect(request.createPost('/api/auth/register')({ email: 'a@b.com' })).rejects.toMatchObject({
    name: 'ApiError',
    status: 409,
    message: '该邮箱已注册',
  })
})

test('HTTP 层失败同样经拦截器归一成 ApiError', async () => {
  const adapter: AxiosAdapter = async config => {
    const response: AxiosResponse = {
      data: { code: 401, message: '请先登录', data: null },
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config,
    }

    throw new AxiosError('Request failed with status code 401', 'ERR_BAD_REQUEST', config, undefined, response)
  }

  const request = createRequest({ adapter })

  await expect(request.createGet('/api/auth/me')()).rejects.toMatchObject({ status: 401, message: '请先登录' })
})

test('createAppRequest 自动附加登录态 Authorization 头与工作空间头，未登录 / 未选空间时不附加', async () => {
  const authorizations: (string | undefined)[] = []
  const workspaces: (string | undefined)[] = []
  const adapter: AxiosAdapter = async config => {
    authorizations.push(config.headers.get('Authorization') as string | undefined)
    workspaces.push(config.headers.get('x-workspace-id') as string | undefined)
    return { data: { code: 0, message: 'ok', data: null }, status: 200, statusText: 'OK', headers: {}, config }
  }

  const signedIn = createAppRequest({ adapter, getToken: () => 'token-1', getWorkspaceId: () => 'ws_1' })
  await signedIn.createGet('/auth/me')()

  const anonymous = createAppRequest({ adapter, getToken: () => undefined, getWorkspaceId: () => undefined })
  await anonymous.createGet('/hello')()

  expect(authorizations).toEqual(['Bearer token-1', undefined])
  expect(workspaces).toEqual(['ws_1', undefined])
})

test('createAppRequest 在 401 时回调 onUnauthorized，非 401 不回调', async () => {
  const seen: unknown[] = []
  const createAdapter =
    (code: number): AxiosAdapter =>
    async config => ({
      data: { code, message: code === 401 ? '请先登录' : '该邮箱已注册', data: null },
      status: code,
      statusText: 'OK',
      headers: {},
      config,
    })

  const unauthorized = createAppRequest({ adapter: createAdapter(401), onUnauthorized: error => seen.push(error) })
  await expect(unauthorized.createGet('/auth/me')()).rejects.toMatchObject({ status: 401 })

  const conflict = createAppRequest({ adapter: createAdapter(409), onUnauthorized: error => seen.push(error) })
  await expect(conflict.createPost('/auth/register')()).rejects.toMatchObject({ status: 409 })

  expect(seen).toHaveLength(1)
})
