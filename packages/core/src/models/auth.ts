import { action, computed, observable } from '@formvk/reactive'
import { ApiError, clearWorkspaceId, saveWorkspaceId } from '@platform/shared'
import type {
  AuthCredentials,
  AuthSession,
  AuthUser,
  RegisterCredentials,
  UpdatePasswordParams,
  UpdateProfileParams,
} from '@platform/types'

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

  /** 是否已完成首次登录态恢复（无 token 或已拉到用户都算完成） */
  @observable accessor ready = false

  @computed get signedIn(): boolean {
    return Boolean(this.token && this.user)
  }

  /** 恢复登录态：token 可能刚在其他页面写入 localStorage，因此每次重新读取 */
  @action async restore(): Promise<void> {
    this.token = readAuthToken()

    if (!this.token || this.user || this.loading) {
      this.ready = true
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
      this.ready = true
    }
  }

  @action async login(credentials: AuthCredentials): Promise<AuthUser> {
    return this.applySession(authService.login(credentials))
  }

  @action async register(credentials: RegisterCredentials): Promise<AuthUser> {
    return this.applySession(authService.register(credentials))
  }

  /** 修改用户名 / 头像，成功后同步更新根模型中的当前用户 */
  @action async updateProfile(input: UpdateProfileParams): Promise<AuthUser> {
    const user = await authService.updateProfile(input)
    this.user = user
    return user
  }

  /** 修改当前账号密码 */
  @action async updatePassword(input: UpdatePasswordParams): Promise<void> {
    await authService.updatePassword(input)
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
    this.ready = true
    clearAuthToken()
    clearWorkspaceId()
  }

  private async applySession(session: Promise<AuthSession>): Promise<AuthUser> {
    this.loading = true

    try {
      const { token, user } = await session
      this.token = token
      this.user = user
      this.ready = true
      saveAuthToken(token)
      // 登录 / 注册后默认进入个人工作空间
      saveWorkspaceId(user.personalWorkspaceId)
      return user
    } finally {
      this.loading = false
    }
  }
}
