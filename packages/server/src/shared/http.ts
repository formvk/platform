/** 读取 Authorization: Bearer <token> 中的 token */
export function readBearerToken(authorization: string | undefined): string | undefined {
  if (!authorization) {
    return undefined
  }

  const [scheme, token] = authorization.split(' ')
  return scheme.toLowerCase() === 'bearer' && token ? token : undefined
}
