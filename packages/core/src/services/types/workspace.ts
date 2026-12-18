import type { WorkspaceMember, WorkspaceSummary } from '@platform/types'

/** GET /workspaces */
export interface WorkspaceListResult {
  workspaces: WorkspaceSummary[]
}

export type WorkspaceResult = WorkspaceSummary

export type MemberResult = WorkspaceMember

export interface CreateWorkspaceParams {
  name: string
}

export interface RenameWorkspaceParams {
  name: string
}

/** GET /workspaces/members */
export interface MemberListResult {
  members: WorkspaceMember[]
}

export interface AddMemberParams {
  email: string
}

export interface MemberParams {
  userId: number
}

export interface OkResult {
  ok: boolean
}
