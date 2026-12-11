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
