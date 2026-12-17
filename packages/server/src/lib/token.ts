import { DEFAULT_DATA_SOURCE_ID } from './env'

/** 256 位随机会话 token，Node 与浏览器统一用 Web Crypto 生成 */
export const SessionTokenSymbol = Symbol.for('SessionToken')

const DATA_SOURCE_SEPARATOR = '.'

export function createSessionToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

/** 会话 token 绑定签发它的数据源，后续请求由 token 自身确定数据源，不依赖客户端请求头 */
export function formatSessionToken(dataSourceId: string, rawToken: string): string {
  return `${dataSourceId}${DATA_SOURCE_SEPARATOR}${rawToken}`
}

/**
 * 解析 token 中携带的数据源标识。
 * 兼容旧版无前缀 token：按默认数据源处理；格式非法（如前缀为空或缺少随机段）返回 undefined。
 */
export function parseSessionToken(token: string): { dataSourceId: string; rawToken: string } | undefined {
  const index = token.indexOf(DATA_SOURCE_SEPARATOR)

  if (index < 0) {
    return { dataSourceId: DEFAULT_DATA_SOURCE_ID, rawToken: token }
  }

  if (index === 0 || index === token.length - 1) {
    return undefined
  }

  return {
    dataSourceId: token.slice(0, index),
    rawToken: token.slice(index + 1),
  }
}
