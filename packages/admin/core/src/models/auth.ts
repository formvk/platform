import { action, computed, observable } from '@formvk/reactive'
import { ApiError, clearAuthToken, clearWorkspaceId, readAuthToken, saveAuthToken } from '@platform/shared'
import { UserRole } from '@platform/types'
import type { AuthCredentials, AuthUser } from '@platform/types'

import { adminAuthService } from '../services'

/** 配置后台登录态模型：与 PC / 移动端共用 token，但只有超级管理员可进入全局管理 */
export class AuthModel {
  @observable accessor token: string | undefined

  @observable accessor user: AuthUser | undefined

  @observable accessor loading = false

  /** 是否已完成首次登录态恢复 */
  @observable accessor ready = false

  @computed get signedIn(): boolean {
    return Boolean(this.token && this.user)
  }

  @computed get isSuperAdmin(): boolean {
    return this.user?.role === UserRole.SuperAdmin
  }

  @action async restore(): Promise<void> {
    this.token = readAuthToken()

    if (!this.token || this.user || this.loading) {
      this.ready = true
      return
    }

    this.loading = true

    try {
      this.user = await adminAuthService.me()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) {
        this.reset()
      }
    } finally {
      this.loading = false
      this.ready = true
    }
  }

  @action async login(credentials: AuthCredentials): Promise<AuthUser> {
    this.loading = true

    try {
      const { token, user } = await adminAuthService.login(credentials)
      this.token = token
      this.user = user
      this.ready = true
      saveAuthToken(token)
      return user
    } finally {
      this.loading = false
    }
  }

  @action async logout(): Promise<void> {
    try {
      await adminAuthService.logout()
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
}
