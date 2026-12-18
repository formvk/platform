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

/**
 * 去掉路由 basename，得到 router 内部路径（以 / 开头）。
 * 例如 stripRouterBase('/platform/pc/settings', '/platform/pc/') → '/settings'
 */
export function stripRouterBase(pathname: string, base: string): string {
  const normalizedBase = withTrailingSlash(base)

  if (pathname.startsWith(normalizedBase)) {
    return `/${pathname.slice(normalizedBase.length)}`
  }

  if (pathname === normalizedBase.replace(/\/+$/, '')) {
    return '/'
  }

  return pathname.startsWith('/') ? pathname : `/${pathname}`
}

const AUTH_REDIRECT_PATHS = new Set(['/login', '/register'])

/**
 * 校验登录后的回跳路径：只允许站内绝对路径，
 * 拒绝协议相对地址（//evil.com）、反斜杠以及登录 / 注册页自身，避免开放重定向和跳转死循环。
 */
export function resolveRedirectPath(raw: string | null | undefined, fallback = '/'): string {
  return resolveInternalPath(raw, AUTH_REDIRECT_PATHS, fallback)
}

const SHARED_BLOCKED_PATHS = new Set(['/login', '/register', '/shared'])

/**
 * 校验 /shared 分享链接的 path 参数：仅允许站内路径，
 * 拒绝登录、注册、/shared 自身与外部地址，避免开放重定向和跳转死循环。
 */
export function resolveSharedPath(raw: string | null | undefined, fallback = '/'): string {
  return resolveInternalPath(raw, SHARED_BLOCKED_PATHS, fallback)
}

function resolveInternalPath(raw: string | null | undefined, blockedPaths: Set<string>, fallback: string): string {
  if (!raw) {
    return fallback
  }

  const value = raw.trim()

  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return fallback
  }

  const pathname = value.split(/[?#]/)[0] ?? ''

  if (blockedPaths.has(pathname)) {
    return fallback
  }

  return value
}

/** 给站内路径附加 redirect 查询参数，根路径或空值不附加 */
export function withRedirect(path: string, redirect: string): string {
  if (!redirect || redirect === '/') {
    return path
  }

  return `${path}?redirect=${encodeURIComponent(redirect)}`
}
