import { API_BASE, createRequest } from '@platform/shared'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'

import { readAuthToken } from '../shared/auth'

/** 接口超时时间：本地服务响应很快，超时即视为异常 */
const TIMEOUT = 15_000

/**
 * 全局请求实例：响应按 { code, message, data } 解包（见 @platform/shared 的 createRequest）。
 * - VITE_LOCAL_SERVER=1：adapter 打到浏览器内的 Hono + PGlite
 * - 不设置：走同源 /platform/api
 */
export const request = createRequest({ baseURL: API_BASE, timeout: TIMEOUT })

request.interceptors.request.use(config => {
  const token = readAuthToken()

  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }

  return config
})

// 保留字面量的 env 读取，未开启本地服务时相关代码在构建阶段会被 tree-shake
if (import.meta.env.VITE_LOCAL_SERVER === '1') {
  request.defaults.adapter = createLocalAdapter()
}

/**
 * 本地服务 adapter：把请求交给浏览器内的 Hono 应用。
 * axios 的 config.url 只有相对路径，baseURL（/platform/api）需要拼回去再去掉 /platform，
 * 这样得到的 /api/auth/login 与 Node 侧路由一致；响应体仍是统一信封，交给拦截器解析。
 */
function createLocalAdapter(): AxiosAdapter {
  return async config => {
    // 动态引入：未开启本地服务时，这段代码与 PGlite 在构建阶段一起被 tree-shake
    const { requestLocalServer } = await import('@platform/server/browser/client')
    const url = `${(config.baseURL ?? '').replace(/^\/platform/, '')}${config.url ?? ''}`
    const result = await requestLocalServer(url, {
      method: (config.method ?? 'get').toUpperCase(),
      headers: toRequestHeaders(config.headers),
      body: toRequestBody(config.data),
    })
    const data: unknown = result.body ? JSON.parse(result.body) : undefined

    return { data, status: result.status, statusText: 'OK', headers: {}, config }
  }
}

/** 去掉值为空的请求头，浏览器内的 Hono 直接塞给 Request */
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

/** 请求头统一小写，交给浏览器内的 Hono */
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
