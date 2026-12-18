import type { ApiResponse } from '@platform/types'
import axios, { AxiosError } from 'axios'
import type { AxiosInstance, AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from 'axios'

/** 后端约定的成功码：所有成功响应都返回 code 0 */
export const SUCCESS_CODE = 0
/** 响应体不符合 { code, message, data } 时使用的错误码 */
const INVALID_RESPONSE_CODE = -1

/**
 * 统一信封下的业务错误：继承 AxiosError，
 * 业务错误（HTTP 200 但 code !== 0）与 HTTP 错误都能通过 `axios.isAxiosError()` 识别，
 * `response` / `config` 也保持与 axios 一致；业务码放在 `status`（axios 的 `code` 是字符串）。
 */
export class ApiError<T = unknown> extends AxiosError<T> {
  /** 业务码：当前复用 HTTP 状态码，-1 表示响应不符合信封 */
  readonly status: number

  /** 信封里的 data，失败时默认是 null，需要时携带错误详情 */
  readonly data: T | undefined

  constructor(
    status: number,
    message: string,
    data?: T,
    config?: InternalAxiosRequestConfig,
    response?: AxiosResponse<T>
  ) {
    super(message, String(status), config, undefined, response)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

export interface CreateRequestOptions extends AxiosRequestConfig {
  /** 非成功响应时的提示回调；不传则只抛 ApiError，由调用方决定怎么展示 */
  onError?: (message: string, body: ApiResponse<unknown>) => void
}

/** 带路径参数模板能力的 axios 实例：四个 createXxx 直接返回信封里的业务数据 */
export interface RequestInstance extends AxiosInstance {
  /** GET：params 里与 url 占位符同名的字段填进路径，其余作为 query */
  createGet<T = unknown, P = Record<string, unknown>>(
    urlTemplate: string,
    options?: AxiosRequestConfig
  ): (params?: P, config?: AxiosRequestConfig) => Promise<T>
  /** POST：data 里与 url 占位符同名的字段填进路径，其余作为请求体 */
  createPost<T = unknown, P = unknown>(
    urlTemplate: string,
    options?: AxiosRequestConfig
  ): (data?: P, config?: AxiosRequestConfig) => Promise<T>
  /** PUT：与 createPost 一致 */
  createPut<T = unknown, P = unknown>(
    urlTemplate: string,
    options?: AxiosRequestConfig
  ): (data?: P, config?: AxiosRequestConfig) => Promise<T>
  /** PATCH：与 createPost 一致 */
  createPatch<T = unknown, P = unknown>(
    urlTemplate: string,
    options?: AxiosRequestConfig
  ): (data?: P, config?: AxiosRequestConfig) => Promise<T>
  /** DELETE：与 createGet 一致 */
  createDelete<T = unknown, P = Record<string, unknown>>(
    urlTemplate: string,
    options?: AxiosRequestConfig
  ): (params?: P, config?: AxiosRequestConfig) => Promise<T>
}

/**
 * 创建 axios 实例：按 { code, message, data } 解析响应。
 * 成功时把 response.data 替换成信封里的 data，业务代码不再关心 code；
 * 失败（code !== 0，或 HTTP 4xx/5xx 带信封）统一抛 ApiError。
 */
export function createRequest(options: CreateRequestOptions = {}): RequestInstance {
  const { onError, ...axiosConfig } = options
  const instance = axios.create(axiosConfig)

  instance.interceptors.response.use(
    response => unwrapResponse(response, onError),
    (error: unknown) => Promise.reject(toApiError(error, onError))
  )

  /** GET 风格的包装：参数既填路径占位符，也作为 query，占位符用掉的字段不再重复发送 */
  function createGet<T = unknown, P = Record<string, unknown>>(urlTemplate: string, options?: AxiosRequestConfig) {
    return async (params?: P, config?: AxiosRequestConfig) => {
      const { url, params: query } = planRequest('get', urlTemplate, params)
      const response = await instance.get<T>(url, { ...options, params: query, ...config })
      return response.data
    }
  }

  /** POST 风格的包装：data 里的占位符字段填进路径，其余仍作为请求体 */
  function createPost<T = unknown, P = unknown>(urlTemplate: string, options?: AxiosRequestConfig) {
    return async (data?: P, config?: AxiosRequestConfig) => {
      const { url, data: payload } = planRequest('post', urlTemplate, data)
      const response = await instance.post<T>(url, payload, { ...options, ...config })
      return response.data
    }
  }

  function createPut<T = unknown, P = unknown>(urlTemplate: string, options?: AxiosRequestConfig) {
    return async (data?: P, config?: AxiosRequestConfig) => {
      const { url, data: payload } = planRequest('put', urlTemplate, data)
      const response = await instance.put<T>(url, payload, { ...options, ...config })
      return response.data
    }
  }

  function createPatch<T = unknown, P = unknown>(urlTemplate: string, options?: AxiosRequestConfig) {
    return async (data?: P, config?: AxiosRequestConfig) => {
      const { url, data: payload } = planRequest('post', urlTemplate, data)
      const response = await instance.patch<T>(url, payload, { ...options, ...config })
      return response.data
    }
  }

  function createDelete<T = unknown, P = Record<string, unknown>>(urlTemplate: string, options?: AxiosRequestConfig) {
    return async (params?: P, config?: AxiosRequestConfig) => {
      const { url, params: query } = planRequest('delete', urlTemplate, params)
      const response = await instance.delete<T>(url, { ...options, params: query, ...config })
      return response.data
    }
  }

  return Object.assign(instance, { createGet, createPost, createPut, createPatch, createDelete })
}

/**
 * 把 `/user/:id/:name` 里的占位符替换成参数值，返回替换后的 url 与剩余参数。
 * 占位符用掉的字段会从剩余参数里删掉，避免既出现在路径里又出现在 query / body 里。
 */
export function resolveUrl(
  urlTemplate: string,
  source: unknown
): { url: string; rest: Record<string, unknown> | undefined } {
  const rest = isRecord(source) ? { ...source } : undefined

  const url = urlTemplate.replace(/:(\w+)/g, (_match, key: string) => {
    const value = rest?.[key]

    if (!rest || value === undefined || value === null) {
      throw new Error(`url 占位符缺少参数：${key}`)
    }

    delete rest[key]
    return encodeURIComponent(toPathValue(key, value))
  })

  return { url, rest }
}

export interface PlannedRequest {
  url: string
  params?: Record<string, unknown>
  data?: unknown
}

/** 按方法合成实际请求：GET / DELETE 用 query，POST / PUT 用请求体，路径占位符在两者里都会被剔除 */
export function planRequest(
  method: 'get' | 'post' | 'put' | 'delete',
  urlTemplate: string,
  input?: unknown
): PlannedRequest {
  const { url, rest } = resolveUrl(urlTemplate, input)

  if (method === 'get' || method === 'delete') {
    return { url, params: rest }
  }

  return { url, data: isRecord(input) ? rest : input }
}

/** 路径占位符只接受字符串、数字与布尔值，避免把对象拼成 [object Object] */
function toPathValue(key: string, value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value.toString()
  }

  throw new Error(`url 占位符参数类型不合法：${key}`)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** 拆信封：非 json 的 responseType 原样返回，其余按 { code, message, data } 解包 */
export function unwrapResponse<T>(
  response: AxiosResponse<unknown>,
  onError?: CreateRequestOptions['onError']
): AxiosResponse<T> {
  // blob / arraybuffer / text 这类响应本身就是业务数据（文件下载等），不套信封
  if (response.config.responseType && response.config.responseType !== 'json') {
    return response as AxiosResponse<T>
  }

  const body = readEnvelope(response.data)

  if (!body) {
    throw new ApiError(INVALID_RESPONSE_CODE, '响应格式错误', undefined, response.config, response)
  }

  if (body.code !== SUCCESS_CODE) {
    onError?.(body.message, body)
    throw new ApiError(body.code, body.message, body.data, response.config, response)
  }

  // 解包后 response.data 即业务数据，service 仍然只取 response.data
  return { ...response, data: body.data as T }
}

/** 错误归一：信封错误转 ApiError，协议错误包装成 -1，其余原样抛回 */
export function toApiError(error: unknown, onError?: CreateRequestOptions['onError']): unknown {
  if (error instanceof ApiError) {
    return error
  }

  if (axios.isAxiosError(error)) {
    const body = readEnvelope(error.response?.data)

    if (body) {
      onError?.(body.message, body)
      return new ApiError(body.code, body.message, body.data, error.config, error.response)
    }

    return error
  }

  // adapter 抛出的协议错误（如本地服务返回了非 JSON 内容）统一成 ApiError
  if (error instanceof Error) {
    return new ApiError(INVALID_RESPONSE_CODE, error.message)
  }

  return error
}

/** 只接受完整的 { code, message, data }，结构不符按协议错误处理 */
export function readEnvelope(value: unknown): ApiResponse<unknown> | undefined {
  if (!value || typeof value !== 'object') {
    return undefined
  }

  const { code, message, data } = value as { code?: unknown; message?: unknown; data?: unknown }

  if (typeof code !== 'number' || typeof message !== 'string') {
    return undefined
  }

  return { code, message, data }
}
