import type { UserRole } from './auth.js'

/** 工作空间类型：数字枚举 */
export enum WorkspaceType {
  Personal = 1,
  Team = 2,
}

/** 工作空间角色：数字枚举 */
export enum WorkspaceRole {
  Owner = 1,
  Admin = 2,
  Member = 3,
}

/** 工作空间摘要：列表与切换器使用，role 为当前用户在该空间的角色 */
export interface WorkspaceSummary {
  id: string
  name: string
  type: WorkspaceType
  role: WorkspaceRole
  ownerId: number
  createdAt: string
}

/** 工作空间成员：userId 来自全局用户表，role 存空间库 */
export interface WorkspaceMember {
  userId: number
  email: string
  role: WorkspaceRole
  joinedAt: string
}

/** 配置后台全局用户列表项 */
export interface AdminUser {
  id: number
  email: string
  username: string
  role: UserRole
  canCreateTeamWorkspace: boolean
  createdAt: string
}
