import { z } from 'zod'

export const userIdParamDto = z.object({
  id: z.coerce.number('用户标识不合法').int('用户标识不合法').positive('用户标识不合法'),
})

export const permissionDto = z.object({
  canCreateTeamWorkspace: z.boolean('权限值不合法'),
})

export type PermissionInput = z.infer<typeof permissionDto>
