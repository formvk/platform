const ABSOLUTE_URL = /^[a-z][a-z\d+\-.]*:\/\//i

export function joinURL(base: string, path: string): string {
  if (ABSOLUTE_URL.test(path)) {
    return path
  }
  if (!base) {
    return path
  }
  if (!path) {
    return base
  }
  return `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`
}

export type QueryValue = string | number | boolean | null | undefined

export function buildQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === '') {
      continue
    }
    search.append(key, String(value))
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}

/**
 * 计算各端路由的 basename：命中自身 base 时用自身 base，否则退回归属的聚合前缀。
 * 同一个页面既能直接以 /platform/pc/settings 访问，也能由聚合入口以 /platform/settings 加载。
 */
export function resolveRouterBase(appBase: string, aggregateBase: string, pathname: string): string {
  const base = withTrailingSlash(appBase)

  return withTrailingSlash(pathname).startsWith(base) ? base : withTrailingSlash(aggregateBase)
}

function withTrailingSlash(path: string): string {
  return `${path.replace(/\/+$/, '')}/`
}
