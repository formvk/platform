import type { AdminSummary, AdminUser } from '@platform/types'

/** GET /admin/global/stats */
export type SummaryResult = AdminSummary

/** GET /admin/global/users */
export interface AdminUserListResult {
  users: AdminUser[]
}

/** PATCH /admin/global/users/:id/permission */
export interface UpdatePermissionParams {
  id: number
  canCreateTeamWorkspace: boolean
}

export type AdminUserResult = AdminUser
