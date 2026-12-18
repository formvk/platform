import { TableModel } from '@formvk/models'
import { action, computed, observable } from '@formvk/reactive'
import { clearWorkspaceId, readWorkspaceId, saveWorkspaceId } from '@platform/shared'
import { WorkspaceRole, WorkspaceType } from '@platform/types'
import type { WorkspaceMember, WorkspaceSummary } from '@platform/types'

import { workspaceService } from '../services'

/**
 * 工作空间业务模型：当前空间存 localStorage，成员列表由 TableModel 驱动，
 * PC 端表格与移动端列表卡片共用同一份数据。
 */
export class WorkspaceModel {
  @observable accessor workspaces: WorkspaceSummary[] = []

  @observable accessor currentId: string | undefined = readWorkspaceId()

  @observable accessor loading = false

  @observable accessor loaded = false

  @observable accessor error: unknown

  readonly membersTable = new TableModel<WorkspaceMember>({
    search: async () => (await workspaceService.listMembers()).members,
  })

  @computed get current(): WorkspaceSummary | undefined {
    return this.workspaces.find(item => item.id === this.currentId)
  }

  @computed get isTeam(): boolean {
    return this.current?.type === WorkspaceType.Team
  }

  @computed get canManageMembers(): boolean {
    return this.isTeam && (this.current?.role === WorkspaceRole.Owner || this.current?.role === WorkspaceRole.Admin)
  }

  @computed get isOwner(): boolean {
    return this.isTeam && this.current?.role === WorkspaceRole.Owner
  }

  @action reset(): void {
    this.workspaces = []
    this.currentId = readWorkspaceId()
    this.loading = false
    this.loaded = false
    this.error = undefined
    this.membersTable.records = []
  }

  @action async load(force: boolean): Promise<void> {
    if (this.loading || (this.loaded && !force)) {
      return
    }

    this.loading = true
    this.error = undefined

    try {
      const { workspaces } = await workspaceService.list()
      this.workspaces = workspaces
      this.loaded = true
      this.ensureCurrent()
    } catch (reason) {
      this.error = reason
    } finally {
      this.loading = false
    }
  }

  @action ensureCurrent(): void {
    const stored = readWorkspaceId()
    const exists = stored && this.workspaces.some(item => item.id === stored)
    const fallback = this.workspaces.find(item => item.type === WorkspaceType.Personal) ?? this.workspaces[0]
    this.applyCurrent(exists ? stored : fallback?.id)
  }

  @action applyCurrent(workspaceId: string | undefined): void {
    this.currentId = workspaceId

    if (workspaceId) {
      saveWorkspaceId(workspaceId)
    } else {
      clearWorkspaceId()
    }
  }

  @action async switchTo(workspaceId: string): Promise<void> {
    this.applyCurrent(workspaceId)
    await this.membersTable.onSearch()
  }

  @action async createTeam(name: string): Promise<WorkspaceSummary> {
    const workspace = await workspaceService.create({ name })
    await this.load(true)
    this.applyCurrent(workspace.id)
    return workspace
  }

  @action async renameCurrent(name: string): Promise<WorkspaceSummary> {
    const workspace = await workspaceService.renameCurrent({ name })
    await this.load(true)
    return workspace
  }

  @action async addMember(email: string): Promise<void> {
    await workspaceService.addMember({ email })
    await this.membersTable.onSearch()
  }

  @action async removeMember(userId: number): Promise<void> {
    await workspaceService.removeMember({ userId })
    await this.membersTable.onSearch()
  }

  @action async promote(userId: number): Promise<void> {
    await workspaceService.addAdmin({ userId })
    await this.membersTable.onSearch()
  }

  @action async demote(userId: number): Promise<void> {
    await workspaceService.removeAdmin({ userId })
    await this.membersTable.onSearch()
  }

  @action async transfer(userId: number): Promise<void> {
    await workspaceService.transfer({ userId })
    await this.load(true)
    await this.membersTable.onSearch()
  }

  @action async leave(): Promise<void> {
    await workspaceService.leave()
    this.applyCurrent(undefined)
    await this.load(true)
  }

  /** 处理 /shared 分享参数：校验可访问后切换空间，无效时回退个人空间 */
  @action async applyShared(workspaceId: string | null): Promise<boolean> {
    await this.load(true)
    const target = workspaceId ? this.workspaces.find(item => item.id === workspaceId) : undefined

    if (!target) {
      this.ensureCurrent()
      return false
    }

    this.applyCurrent(target.id)
    return true
  }
}
