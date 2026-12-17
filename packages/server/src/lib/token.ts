/** 256 位随机会话 token，Node 与浏览器统一用 Web Crypto 生成 */
export const SessionTokenSymbol = Symbol.for('SessionToken')

export function createSessionToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}
