import { useRequest } from '@platform/hooks'
import type { AuthUser } from '@platform/types'

import { clearAuthToken, fetchCurrentUser, logoutAccount, readAuthToken } from '../shared/auth'

export interface UseAuthResult {
  user: AuthUser | undefined
  loading: boolean
  logout: () => Promise<void>
}

/** 读取当前登录用户；token 失效时自动清理并按未登录处理 */
export function useAuth(): UseAuthResult {
  const { data, loading, reload } = useRequest<AuthUser | undefined>(async () => {
    if (!readAuthToken()) {
      return undefined
    }

    try {
      return await fetchCurrentUser()
    } catch {
      clearAuthToken()
      return undefined
    }
  })

  const logout = async () => {
    try {
      await logoutAccount()
    } catch {
      // 会话已失效时也允许退出
    }

    clearAuthToken()
    reload()
  }

  return { user: data, loading, logout }
}
