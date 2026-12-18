import {
  ApiError,
  clearAuthToken,
  clearWorkspaceId,
  createAppRequest,
  createLazyAdapter,
  joinURL,
  readAuthToken,
  readWorkspaceId,
  resolveRouterBase,
  stripRouterBase,
} from '@platform/shared'
import { isAxiosError } from 'axios'

/** 登录 / 注册接口本身的 401 由表单展示，不触发跳转 */
const AUTH_ENDPOINTS = new Set(['/auth/login', '/auth/register'])
/** 已经在登录 / 注册页时不重复跳转，避免死循环 */
const AUTH_PATHS = new Set(['/login', '/register'])

let redirecting = false

/**
 * 401 时清理登录态并带上当前页面地址跳转登录页，
 * 登录成功后登录页会读取 redirect 参数回跳原页面。
 */
function handleUnauthorized(error: unknown): void {
  if (redirecting || isAuthEndpoint(error)) {
    return
  }

  const base = resolveRouterBase(import.meta.env.BASE_URL, '/platform/', window.location.pathname)
  const routerPathname = stripRouterBase(window.location.pathname, base)

  if (AUTH_PATHS.has(routerPathname)) {
    return
  }

  redirecting = true
  clearAuthToken()
  clearWorkspaceId()

  const redirect = `${routerPathname}${window.location.search}${window.location.hash}`
  window.location.replace(`${joinURL(base, 'login')}?redirect=${encodeURIComponent(redirect)}`)
}

function isAuthEndpoint(error: unknown): boolean {
  const url = error instanceof ApiError || isAxiosError(error) ? error.config?.url : undefined
  return url !== undefined && AUTH_ENDPOINTS.has(url.split('?')[0] ?? url)
}

/**
 * 全局请求实例：响应按 { code, message, data } 解包（见 @platform/shared 的 createRequest）。
 * - VITE_LOCAL_SERVER=1：adapter 打到浏览器内的 Hono + PGlite
 * - 不设置：走同源 /platform/api
 */
export const request = createAppRequest({
  getToken: readAuthToken,
  getWorkspaceId: readWorkspaceId,
  onUnauthorized: handleUnauthorized,
})

// 保留字面量的 env 读取，未开启本地服务时相关代码在构建阶段会被 tree-shake
if (import.meta.env.VITE_LOCAL_SERVER === '1') {
  request.defaults.adapter = createLazyAdapter(() =>
    import('@platform/server/browser/client').then(({ createLocalServerAdapter }) => createLocalServerAdapter())
  )
}
