import type { ApiResponse } from '@platform/types'
import { AxiosError, isAxiosError } from 'axios'
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios'

import { ApiError, createRequest } from '../src/request'

/** 用自定义 adapter 直接喂信封，避免真的发请求 */
function createStub(handler: (config: InternalAxiosRequestConfig) => Partial<AxiosResponse>) {
  const adapter: AxiosAdapter = async config => ({
    data: undefined,
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
    ...handler(config),
  })

  return createRequest({ adapter })
}

/** 记录每次请求的 url / params / data，用于校验路径占位符替换结果 */
function createCapturing() {
  const captured: { url?: string; method?: string; params?: unknown; data?: unknown }[] = []

  const request = createRequest({
    adapter: async config => {
      captured.push({ url: config.url, method: config.method, params: config.params, data: config.data })

      return {
        data: { code: 0, message: 'ok', data: { ok: true } },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    },
  })

  return { request, captured }
}

test('成功响应把 response.data 解包成信封里的 data', async () => {
  const request = createStub(() => ({ data: { code: 0, message: 'ok', data: { value: 42 } } }))

  const response = await request.get<{ value: number }>('/demo')

  expect(response.data).toEqual({ value: 42 })
})

test('业务错误抛 ApiError 并触发 onError 提示', async () => {
  const messages: string[] = []
  const request = createRequest({
    adapter: async config => ({
      data: { code: 409, message: '该邮箱已注册', data: null },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }),
    onError: message => messages.push(message),
  })

  const failure = await request.post('/demo').catch((reason: unknown) => reason)

  expect(failure).toBeInstanceOf(AxiosError)
  expect(failure).toMatchObject({ name: 'ApiError', status: 409, message: '该邮箱已注册' })
  expect(isAxiosError(failure)).toBe(true)
  expect(messages).toEqual(['该邮箱已注册'])
})

test('responseType 不是 json 时不做信封解包，原样返回', async () => {
  const request = createStub(() => ({ data: 'a,b\n1,2' }))

  const response = await request.get<string>('/export', { responseType: 'text' })

  expect(response.data).toBe('a,b\n1,2')
})

test('HTTP 错误响应同样按信封解析成 ApiError', async () => {
  const body: ApiResponse<null> = { code: 401, message: '请先登录', data: null }
  const request = createRequest({
    adapter: async config => {
      const response: AxiosResponse = {
        data: body,
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config,
      }

      throw new AxiosError('Request failed with status code 401', 'ERR_BAD_REQUEST', config, undefined, response)
    },
  })

  await expect(request.get('/demo')).rejects.toBeInstanceOf(ApiError)
  await expect(request.get('/demo')).rejects.toMatchObject({ status: 401, message: '请先登录' })
})

test('响应体不符合信封时按协议错误处理', async () => {
  const request = createStub(() => ({ data: { hello: 'world' } }))

  await expect(request.get('/demo')).rejects.toMatchObject({ status: -1, message: '响应格式错误' })
})

test('createGet 把占位符填进路径，剩余参数才作为 query', async () => {
  const { request, captured } = createCapturing()

  const send = request.createGet<{ ok: boolean }, { id: number; name: string; page: number }>('/api/user/:id/:name')
  const result = await send({ id: 1, name: 'jack', page: 2 })

  expect(result).toEqual({ ok: true })
  expect(captured[0]).toMatchObject({ url: '/api/user/1/jack', method: 'get', params: { page: 2 } })
})

test('createDelete 与 createGet 一致，路径参数不重复放进 query', async () => {
  const { request, captured } = createCapturing()

  await request.createDelete('/api/user/:id')({ id: 2, force: true })

  expect(captured[0]).toMatchObject({ url: '/api/user/2', method: 'delete', params: { force: true } })
})

test('createPost 与 createPut 从 data 里取路径参数，剩余字段仍是请求体', async () => {
  const { request, captured } = createCapturing()

  await request.createPost('/api/user/:id')({ id: 3, name: 'jack' })
  await request.createPut('/api/user/:id')({ id: 4, name: 'rose' })

  // axios 在进 adapter 前会把对象序列化成字符串，这里解析回来校验请求体
  expect(captured[0]).toMatchObject({ url: '/api/user/3', method: 'post' })
  expect(JSON.parse(captured[0]?.data as string)).toEqual({ name: 'jack' })
  expect(captured[1]).toMatchObject({ url: '/api/user/4', method: 'put' })
  expect(JSON.parse(captured[1]?.data as string)).toEqual({ name: 'rose' })
})

test('占位符参数缺失时直接抛错，路径参数会做 URL 编码', async () => {
  const { request } = createCapturing()

  expect(() => request.createGet('/api/user/:id')({})).toThrow('url 占位符缺少参数：id')

  const { request: encodedRequest, captured } = createCapturing()
  await encodedRequest.createGet<{ ok: boolean }, { name: string }>('/api/user/:name')({ name: '张 三' })

  expect(captured[0]).toMatchObject({ url: `/api/user/${encodeURIComponent('张 三')}` })
})
