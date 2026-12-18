import { request } from './request'
import type {
  AddMemberParams,
  MemberListResult,
  MemberParams,
  MemberResult,
  OkResult,
  RenameWorkspaceParams,
  WorkspaceListResult,
  WorkspaceResult,
} from './types'

/** 工作空间接口：工作空间 id 由请求头 x-workspace-id 携带，URL 上不出现空间 id */
export class WorkspaceService {
  /** GET /workspaces */
  readonly list = request.createGet<WorkspaceListResult>('/workspaces')

  /** POST /workspaces */
  readonly create = request.createPost<WorkspaceResult, { name: string }>('/workspaces')

  /** PATCH /workspaces/current */
  readonly renameCurrent = request.createPatch<WorkspaceResult, RenameWorkspaceParams>('/workspaces/current')

  /** GET /workspaces/members */
  readonly listMembers = request.createGet<MemberListResult>('/workspaces/members')

  /** POST /workspaces/members */
  readonly addMember = request.createPost<MemberResult, AddMemberParams>('/workspaces/members')

  /** DELETE /workspaces/members/:userId */
  readonly removeMember = request.createDelete<OkResult, MemberParams>('/workspaces/members/:userId')

  /** POST /workspaces/leave */
  readonly leave = request.createPost<OkResult>('/workspaces/leave')

  /** POST /workspaces/admins */
  readonly addAdmin = request.createPost<MemberResult, MemberParams>('/workspaces/admins')

  /** DELETE /workspaces/admins/:userId */
  readonly removeAdmin = request.createDelete<MemberResult, MemberParams>('/workspaces/admins/:userId')

  /** PUT /workspaces/ownership */
  readonly transfer = request.createPut<OkResult, MemberParams>('/workspaces/ownership')
}

export const workspaceService = new WorkspaceService()
