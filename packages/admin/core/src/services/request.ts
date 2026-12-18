import { createAppRequest, createLazyAdapter, readAuthToken } from '@platform/shared'

/**
 * 全局请求实例：响应按 { code, message, data } 解包（见 @platform/shared 的 createRequest）。
 * 与 PC / 移动端共用登录态 token，配置后台接口（如 /admin/stats）同样携带 Authorization 头。
 * - VITE_LOCAL_SERVER=1：adapter 打到浏览器内的 Hono + PGlite
 * - 不设置：走同源 /platform/api
 */
export const request = createAppRequest({ getToken: readAuthToken })

// 保留字面量的 env 读取，未开启本地服务时相关代码在构建阶段会被 tree-shake
if (import.meta.env.VITE_LOCAL_SERVER === '1') {
  request.defaults.adapter = createLazyAdapter(() =>
    import('@platform/server/browser/client').then(({ createLocalServerAdapter }) => createLocalServerAdapter())
  )
}
