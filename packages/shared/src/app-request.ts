import { isAxiosError } from 'axios'
import type { AxiosAdapter } from 'axios'

import { API_BASE } from './api'
import type { CreateRequestOptions, RequestInstance } from './request'
import { ApiError, createRequest } from './request'

/** 接口超时时间：需覆盖浏览器本地服务选主、首次建库与转发重试的总耗时 */
const TIMEOUT = 30_000

export interface CreateAppRequestOptions extends Omit<CreateRequestOptions, 'baseURL'> {
  /** 读取当前登录态 token，存在时自动附加 Authorization 头 */
  getToken?: () => string | undefined
  /** 读取当前工作空间 id，存在时自动附加 x-workspace-id 头 */
  getWorkspaceId?: () => string | undefined
  /** 收到 401 响应时回调（如清理登录态并跳转登录页） */
  onUnauthorized?: (error: unknown) => void
}

/**
 * 创建业务请求实例：固定接口前缀与超时，并按需附加登录态请求头。
 * 四端与配置后台共用这一份，避免两端拦截器逻辑漂移。
 */
export function createAppRequest(options: CreateAppRequestOptions = {}): RequestInstance {
  const { getToken, getWorkspaceId, onUnauthorized, ...requestOptions } = options
  const request = createRequest({ baseURL: API_BASE, timeout: TIMEOUT, ...requestOptions })

  if (getToken || getWorkspaceId) {
    request.interceptors.request.use(config => {
      const token = getToken?.()

      if (token) {
        config.headers.set('Authorization', `Bearer ${token}`)
      }

      const workspaceId = getWorkspaceId?.()

      if (workspaceId) {
        config.headers.set('x-workspace-id', workspaceId)
      }

      return config
    })
  }

  if (onUnauthorized) {
    request.interceptors.response.use(undefined, (error: unknown) => {
      if (isUnauthorizedError(error)) {
        onUnauthorized(error)
      }

      return Promise.reject(error)
    })
  }

  return request
}

/** 业务错误码复用 HTTP 状态码，信封错误与普通 HTTP 401 都要识别 */
function isUnauthorizedError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.status === 401
  }

  return isAxiosError(error) && error.response?.status === 401
}

/** 懒加载本地服务 adapter：只有首次请求时才动态引入 @platform/server/browser/client */
export function createLazyAdapter(load: () => Promise<AxiosAdapter>): AxiosAdapter {
  let adapter: Promise<AxiosAdapter> | null = null

  return async config => {
    adapter ??= load()
    return (await adapter)(config)
  }
}
