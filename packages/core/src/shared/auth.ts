/** 登录态保存在 localStorage，刷新页面后仍可恢复；request 拦截器据此补 Authorization 头 */
const AUTH_TOKEN_KEY = 'platform.auth.token'

export function readAuthToken(): string | undefined {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY) ?? undefined
  } catch {
    // 禁用存储时按未登录处理
    return undefined
  }
}

export function saveAuthToken(token: string): void {
  try {
    window.localStorage.setItem(AUTH_TOKEN_KEY, token)
  } catch {
    // 存储不可用时仅放弃持久化，不阻断登录流程
  }
}

export function clearAuthToken(): void {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_KEY)
  } catch {
    // 忽略清理失败
  }
}
