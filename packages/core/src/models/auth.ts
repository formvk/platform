import { action, computed, observable } from '@formvk/reactive'
import { ApiError } from '@platform/shared'
import type { AuthCredentials, AuthSession, AuthUser } from '@platform/types'

import { authService } from '../services'
import { clearAuthToken, readAuthToken, saveAuthToken } from '../shared/auth'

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
      this.user = await authService.me()
    } catch (reason) {
      // 只有会话确实失效（401）才清理本地 token，网络抖动或服务异常保留登录态待下次重试
      if (reason instanceof ApiError && reason.status === 401) {
        this.reset()
      }
    } finally {
      this.loading = false
    }
  }

  @action async login(credentials: AuthCredentials): Promise<AuthUser> {
    return this.applySession(authService.login(credentials))
  }

  @action async register(credentials: AuthCredentials): Promise<AuthUser> {
    return this.applySession(authService.register(credentials))
  }

  @action async logout(): Promise<void> {
    try {
      await authService.logout()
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
