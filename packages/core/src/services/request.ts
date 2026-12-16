import { API_BASE } from '@platform/shared'
import axios from 'axios'
import type { AxiosAdapter, AxiosInstance, AxiosRequestConfig, InternalAxiosRequestConfig } from 'axios'

import { readAuthToken } from '../shared/auth'
import { mockRoutes } from './mocks'

/** 接口超时时间：本地服务响应很快，超时即视为异常 */
const TIMEOUT = 15_000

/** mock 处理器收到的请求信息，body 已按 JSON 解析 */
export interface MockRequest {
  data?: unknown
  params?: unknown
  headers: Record<string, string | undefined>
}

export type MockHandler = (request: MockRequest) => unknown

/** mock 路由表：键为「方法 路径」，路径与 service 里传入的相对路径一致 */
export type MockRoutes = Record<string, MockHandler>

/**
 * 创建 axios 实例：统一 baseURL、超时、登录态请求头与错误文案。
 * - VITE_MOCK=1：adapter 换成 mock 路由表，请求不出网
 * - VITE_LOCAL_SERVER=1：adapter 打到浏览器 Worker 里的 Hono（sqlite-wasm）
 * - 都不设置：走同源 /platform/api
 */
export function createRequest(config: AxiosRequestConfig = {}): AxiosInstance {
  const instance = axios.create({ baseURL: API_BASE, timeout: TIMEOUT, ...config })

  instance.interceptors.request.use(requestConfig => {
    const token = readAuthToken()

    if (token) {
      requestConfig.headers.set('Authorization', `Bearer ${token}`)
    }

    return requestConfig
  })

  instance.interceptors.response.use(
    response => response,
    (error: unknown) => Promise.reject(toRequestError(error))
  )

  // 保留字面量的 env 读取，未开启对应模式时相关代码在构建阶段会被 tree-shake
  if (import.meta.env.VITE_MOCK === '1') {
    instance.defaults.adapter = createMockAdapter(mockRoutes)
  } else if (import.meta.env.VITE_LOCAL_SERVER === '1') {
    instance.defaults.adapter = createLocalAdapter()
  }

  return instance
}

export const request = createRequest()

/** mock adapter：按「方法 路径」查表，未实现的接口直接抛错提醒补 mock */
function createMockAdapter(routes: MockRoutes): AxiosAdapter {
  return async config => {
    const method = (config.method ?? 'get').toUpperCase()
    const path = config.url ?? ''
    const handler = routes[`${method} ${path}`]

    if (!handler) {
      throw new Error(`mock 模式未实现的接口：${method} ${path}`)
    }

    const data = await handler({
      data: readBody(config.data),
      params: config.params,
      headers: toHeaderRecord(config.headers),
    })

    return { data, status: 200, statusText: 'OK', headers: {}, config }
  }
}

/**
 * 本地服务 adapter：把请求交给浏览器内的 Hono 应用。
 * axios 的 config.url 只有相对路径，baseURL（/platform/api）需要拼回去再去掉 /platform，
 * 这样得到的 /api/auth/login 与 Node 侧路由一致。
 */
function createLocalAdapter(): AxiosAdapter {
  return async config => {
    // 动态引入：未开启本地服务时，这段代码与 sqlocal 在构建阶段一起被 tree-shake
    const { requestLocalServer } = await import('@platform/server/browser/client')
    const url = `${(config.baseURL ?? '').replace(/^\/platform/, '')}${config.url ?? ''}`
    const result = await requestLocalServer(url, {
      method: (config.method ?? 'get').toUpperCase(),
      headers: toRequestHeaders(config.headers),
      body: toRequestBody(config.data),
    })

    const data: unknown = result.body ? JSON.parse(result.body) : undefined

    if (result.status >= 400) {
      throw new Error(readErrorMessage(data) ?? `本地服务请求失败（${result.status}）`)
    }

    return { data, status: result.status, statusText: 'OK', headers: {}, config }
  }
}

/** 去掉值为空的请求头，Worker 侧直接塞给 Request */
function toRequestHeaders(headers: InternalAxiosRequestConfig['headers']): Record<string, string> {
  const record = toHeaderRecord(headers)

  return Object.fromEntries(Object.entries(record).filter((entry): entry is [string, string] => entry[1] !== undefined))
}

function toRequestBody(data: unknown): string | undefined {
  if (data === undefined || data === null) {
    return undefined
  }

  return typeof data === 'string' ? data : JSON.stringify(data)
}

/** axios 交给 adapter 的 data 可能是对象，也可能是已序列化的字符串 */
function readBody(data: unknown): unknown {
  if (typeof data !== 'string') {
    return data
  }

  try {
    return JSON.parse(data)
  } catch {
    return data
  }
}

/** 请求头统一小写，mock 里按 authorization 读取 token */
function toHeaderRecord(headers: InternalAxiosRequestConfig['headers']): Record<string, string | undefined> {
  const entries = Object.entries(headers.toJSON()) as [string, unknown][]

  return Object.fromEntries(entries.map(([key, value]) => [key.toLowerCase(), toHeaderValue(value)]))
}

function toHeaderValue(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    return value.join(', ')
  }

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }

  return undefined
}

/** 后端错误统一返回 { message }，取出来直接给表单与页面展示 */
function toRequestError(error: unknown): Error {
  if (axios.isAxiosError(error)) {
    const message = readErrorMessage(error.response?.data)

    if (message) {
      return new Error(message)
    }
  }

  return error instanceof Error ? error : new Error(String(error))
}

function readErrorMessage(data: unknown): string | undefined {
  if (!data || typeof data !== 'object' || !('message' in data)) {
    return undefined
  }

  const { message } = data as { message: unknown }

  if (typeof message === 'string' && message) {
    return message
  }

  return Array.isArray(message) && message.length > 0 ? message.join('；') : undefined
}
