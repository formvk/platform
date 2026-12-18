import { z } from 'zod'

export const MIN_PASSWORD_LENGTH = 8
/** 限制密码最大长度，避免超长输入放大 PBKDF2 计算开销 */
export const MAX_PASSWORD_LENGTH = 128
/** 用户名长度上限 */
export const MAX_USERNAME_LENGTH = 30
/** 头像字段最大长度（允许上传压缩后的 data URL） */
export const MAX_AVATAR_LENGTH = 500_000

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const HTTP_AVATAR_PATTERN = /^https?:\/\/\S+$/
const RELATIVE_AVATAR_PATTERN = /^\/\S*$/
const DATA_AVATAR_PATTERN = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/

/** 邮箱统一去空格并转小写，避免大小写造成重复账号 */
const emailDto = z.string('请输入有效的邮箱地址').trim().toLowerCase().regex(EMAIL_PATTERN, '请输入有效的邮箱地址')

const usernameDto = z
  .string('请输入用户名')
  .trim()
  .min(1, '请输入用户名')
  .max(MAX_USERNAME_LENGTH, `用户名最多 ${MAX_USERNAME_LENGTH} 位`)

const passwordDto = z
  .string('请输入密码')
  .min(MIN_PASSWORD_LENGTH, `密码至少 ${MIN_PASSWORD_LENGTH} 位`)
  .max(MAX_PASSWORD_LENGTH, `密码最多 ${MAX_PASSWORD_LENGTH} 位`)

/** 头像允许留空、http(s) 地址、站内相对路径或图片 data URL */
const avatarDto = z
  .string('头像格式不正确')
  .trim()
  .max(MAX_AVATAR_LENGTH, '头像数据过大')
  .refine(
    value =>
      value === '' ||
      HTTP_AVATAR_PATTERN.test(value) ||
      RELATIVE_AVATAR_PATTERN.test(value) ||
      DATA_AVATAR_PATTERN.test(value),
    '头像格式不正确'
  )

/** 注册入参：用户名、邮箱格式与密码长度在进入 service 前就校验掉 */
export const registerDto = z.object({
  username: usernameDto,
  email: emailDto,
  password: passwordDto,
  avatar: avatarDto.optional(),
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

/** 修改个人资料：用户名与头像都可选，但至少传一个 */
export const updateProfileDto = z
  .object({
    username: usernameDto.optional(),
    avatar: avatarDto.optional(),
  })
  .refine(input => input.username !== undefined || input.avatar !== undefined, '请提供要修改的资料')

/** 修改密码：校验当前密码与新密码长度 */
export const updatePasswordDto = z.object({
  currentPassword: z.string('请输入当前密码').min(1, '请输入当前密码').max(MAX_PASSWORD_LENGTH),
  newPassword: passwordDto,
})

export type RegisterInput = z.infer<typeof registerDto>
export type LoginInput = z.infer<typeof loginDto>
export type UpdateProfileInput = z.infer<typeof updateProfileDto>
export type UpdatePasswordInput = z.infer<typeof updatePasswordDto>
