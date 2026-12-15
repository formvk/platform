import { getAPIBase, postJSON, requestJSON } from '@platform/shared'
import type { AuthCredentials, AuthSession, AuthUser } from '@platform/types'

/** 登录态保存在 localStorage，刷新页面后仍可恢复 */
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

function authHeaders(): Record<string, string> {
  const token = readAuthToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export function registerAccount(credentials: AuthCredentials): Promise<AuthSession> {
  return postJSON<AuthSession>(`${getAPIBase()}/auth/register`, credentials)
}

export function loginAccount(credentials: AuthCredentials): Promise<AuthSession> {
  return postJSON<AuthSession>(`${getAPIBase()}/auth/login`, credentials)
}

export function fetchCurrentUser(): Promise<AuthUser> {
  return requestJSON<AuthUser>(`${getAPIBase()}/auth/me`, { headers: authHeaders() })
}

export function logoutAccount(): Promise<{ ok: boolean }> {
  return postJSON<{ ok: boolean }>(`${getAPIBase()}/auth/logout`, {}, { headers: authHeaders() })
}
