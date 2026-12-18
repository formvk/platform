import { z } from 'zod'

export const MIN_PASSWORD_LENGTH = 8
/** 限制密码最大长度，避免超长输入放大 PBKDF2 计算开销 */
export const MAX_PASSWORD_LENGTH = 128

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** 邮箱统一去空格并转小写，避免大小写造成重复账号 */
const emailDto = z.string('请输入有效的邮箱地址').trim().toLowerCase().regex(EMAIL_PATTERN, '请输入有效的邮箱地址')

/** 注册入参：邮箱格式与密码长度在进入 service 前就校验掉 */
export const registerDto = z.object({
  email: emailDto,
  password: z
    .string('请输入密码')
    .min(MIN_PASSWORD_LENGTH, `密码至少 ${MIN_PASSWORD_LENGTH} 位`)
    .max(MAX_PASSWORD_LENGTH, `密码最多 ${MAX_PASSWORD_LENGTH} 位`),
})

/**
 * 登录入参：只做归一，不校验格式与长度，
 * 非法输入最终由 service 统一返回「邮箱或密码错误」；超长密码直接按空值处理，避免无效哈希计算。
 */
export const loginDto = z
  .object({
    email: z.string().trim().toLowerCase().catch(''),
    password: z.string().max(MAX_PASSWORD_LENGTH).catch(''),
  })
  .catch({ email: '', password: '' })

export type RegisterInput = z.infer<typeof registerDto>
export type LoginInput = z.infer<typeof loginDto>
