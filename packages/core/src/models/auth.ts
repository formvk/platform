import { action, computed, observable } from '@formvk/reactive'
import type { AuthCredentials, AuthSession, AuthUser } from '@platform/types'

import {
  clearAuthToken,
  fetchCurrentUser,
  loginAccount,
  logoutAccount,
  readAuthToken,
  registerAccount,
  saveAuthToken,
} from '../shared/auth'

/**
 * 登录态业务模型：`@observable` 存可写状态、`@computed` 派生只读值、`@action` 包裹写操作，
 * 由根模型持有，容器通过 `useAuth` 读取。
 */
export class AuthModel {
  @observable accessor token: string | undefined

  @observable accessor user: AuthUser | undefined

  @observable accessor loading = false

  @computed get signedIn(): boolean {
    return Boolean(this.token && this.user)
  }

  /** 恢复登录态：token 可能刚在其他页面写入 localStorage，因此每次重新读取 */
  @action async restore(): Promise<void> {
    this.token = readAuthToken()

    if (!this.token || this.user || this.loading) {
      return
    }

    this.loading = true

    try {
      this.user = await fetchCurrentUser()
    } catch {
      this.reset()
    } finally {
      this.loading = false
    }
  }

  @action async login(credentials: AuthCredentials): Promise<AuthUser> {
    return this.applySession(loginAccount(credentials))
  }

  @action async register(credentials: AuthCredentials): Promise<AuthUser> {
    return this.applySession(registerAccount(credentials))
  }

  @action async logout(): Promise<void> {
    try {
      await logoutAccount()
    } catch {
      // 会话已失效时也允许退出
    }

    this.reset()
  }

  @action reset(): void {
    this.token = undefined
    this.user = undefined
    clearAuthToken()
  }

  private async applySession(session: Promise<AuthSession>): Promise<AuthUser> {
    this.loading = true

    try {
      const { token, user } = await session
      this.token = token
      this.user = user
      saveAuthToken(token)
      return user
    } finally {
      this.loading = false
    }
  }
}
