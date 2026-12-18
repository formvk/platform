import { z } from 'zod'

const workspaceNameDto = z
  .string('请输入工作空间名称')
  .trim()
  .min(1, '请输入工作空间名称')
  .max(50, '工作空间名称最多 50 个字符')

export const createWorkspaceDto = z.object({
  name: workspaceNameDto,
})

export const renameWorkspaceDto = z.object({
  name: workspaceNameDto,
})

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceDto>
export type RenameWorkspaceInput = z.infer<typeof renameWorkspaceDto>
