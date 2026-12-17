import { API_BASE, createRequest } from '@platform/shared'
import type { AxiosAdapter } from 'axios'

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
 * 本地服务 adapter：请求转换与 Hono 调用都在 @platform/server/browser/client，
 * 这里只负责按需动态引入，未开启本地服务时它连同 PGlite 一起被 tree-shake。
 */
function createLocalAdapter(): AxiosAdapter {
  let adapter: Promise<AxiosAdapter> | null = null

  return async config => {
    adapter ??= import('@platform/server/browser/client').then(({ createLocalServerAdapter }) =>
      createLocalServerAdapter()
    )

    return (await adapter)(config)
  }
}
