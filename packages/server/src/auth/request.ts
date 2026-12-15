import type { AuthCredentials } from '@platform/types'

/** 把任意 HTTP body 归一成凭证，缺失字段用空串交给 usecase 校验 */
export function readCredentials(body: unknown): AuthCredentials {
  const record = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {}

  return {
    email: typeof record.email === 'string' ? record.email : '',
    password: typeof record.password === 'string' ? record.password : '',
  }
}

/** 读取 Authorization: Bearer <token> 中的 token */
export function readBearerToken(authorization: string | undefined): string | undefined {
  if (!authorization) {
    return undefined
  }

  const [scheme, token] = authorization.split(' ')
  return scheme.toLowerCase() === 'bearer' && token ? token : undefined
}
