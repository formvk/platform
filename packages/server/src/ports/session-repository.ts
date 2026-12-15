export interface SessionRecord {
  token: string
  userId: number
  createdAt: string
  /** ISO 时间字符串，按字典序可直接与当前时间比较 */
  expiresAt: string
}

export interface SessionRepository {
  create(session: SessionRecord): Promise<void>
  /** 只返回 token 匹配且未过期的会话 */
  findValid(token: string, now: string): Promise<SessionRecord | undefined>
  deleteByToken(token: string): Promise<void>
}
