import {
  ApiError,
  clearAuthToken,
  createAppRequest,
  createLazyAdapter,
  joinURL,
  readAuthToken,
  resolveRouterBase,
  stripRouterBase,
} from '@platform/shared'
import { isAxiosError } from 'axios'

const AUTH_ENDPOINTS = new Set(['/auth/login'])
const AUTH_PATHS = new Set(['/login'])

let redirecting = false

/** 配置后台 401：清理登录态并跳转配置后台登录页 */
function handleUnauthorized(error: unknown): void {
  if (redirecting || isAuthEndpoint(error)) {
    return
  }

  const base = resolveRouterBase(import.meta.env.BASE_URL, '/platform/admin/', window.location.pathname)
  const routerPathname = stripRouterBase(window.location.pathname, base)

  if (AUTH_PATHS.has(routerPathname)) {
    return
  }

  redirecting = true
  clearAuthToken()

  const redirect = `${routerPathname}${window.location.search}${window.location.hash}`
  window.location.replace(`${joinURL(base, 'login')}?redirect=${encodeURIComponent(redirect)}`)
}

function isAuthEndpoint(error: unknown): boolean {
  const url = error instanceof ApiError || isAxiosError(error) ? error.config?.url : undefined
  return url !== undefined && AUTH_ENDPOINTS.has(url.split('?')[0] ?? url)
}

/**
 * 配置后台全局请求实例：与 PC / 移动端共用登录态 token，响应按统一信封解包。
 * 配置后台不携带工作空间头，只访问全局管理接口。
 */
export const request = createAppRequest({ getToken: readAuthToken, onUnauthorized: handleUnauthorized })

// 保留字面量的 env 读取，未开启本地服务时相关代码在构建阶段会被 tree-shake
if (import.meta.env.VITE_LOCAL_SERVER === '1') {
  request.defaults.adapter = createLazyAdapter(() =>
    import('@platform/server/browser/client').then(({ createLocalServerAdapter }) => createLocalServerAdapter())
  )
}
