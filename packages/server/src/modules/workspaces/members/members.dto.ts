import { z } from 'zod'

export const addMemberDto = z.object({
  email: z
    .string('请输入邮箱')
    .trim()
    .toLowerCase()
    .min(1, '请输入邮箱')
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, '请输入有效的邮箱地址'),
})

export const userIdParamDto = z.object({
  userId: z.coerce.number('成员标识不合法').int('成员标识不合法').positive('成员标识不合法'),
})

export const userIdBodyDto = z.object({
  userId: z.number('成员标识不合法').int('成员标识不合法').positive('成员标识不合法'),
})

export type AddMemberInput = z.infer<typeof addMemberDto>
