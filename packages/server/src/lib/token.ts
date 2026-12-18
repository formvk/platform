/** 256 位随机会话 token，Node 与浏览器统一用 Web Crypto 生成 */
export const SessionTokenSymbol = Symbol.for('SessionToken')

/** 工作空间 id 生成器：ws_ 前缀 + 随机串，便于与全局库标识区分 */
export const WorkspaceIdSymbol = Symbol.for('WorkspaceId')

function randomHex(byteLength: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength))
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

export function createSessionToken(): string {
  return randomHex(32)
}

export function createWorkspaceId(): string {
  return `ws_${randomHex(16)}`
}
