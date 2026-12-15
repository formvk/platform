export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const MIN_PASSWORD_LENGTH = 8

/** 邮箱统一去空格并转小写，避免大小写造成重复账号 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}
