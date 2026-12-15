import { createSqliteStatsRepository } from '../db/sqlite/stats-repository'
import { systemClock } from '../ports/clock'
import type { SqlDatabase } from '../ports/sql-database'
import { createGetAdminSummary } from '../usecases/get-admin-summary'
import { createGetGreeting } from '../usecases/get-greeting'

export interface LocalApiRequest {
  method: string
  /** 含查询串的路径，如 /platform/api/admin/stats?scope=all */
  path: string
  body?: string
}

export interface LocalApiResponse {
  status: number
  body: unknown
}

export type LocalApiHandler = (request: LocalApiRequest) => Promise<LocalApiResponse>

interface Route {
  method: string
  path: string
  handle: () => unknown
}

/** 浏览器侧独立的路由表：只复用 usecase，不复用 Nest 的控制器。 */
export function createLocalApi(database: SqlDatabase): LocalApiHandler {
  const getGreeting = createGetGreeting(systemClock)
  const getAdminSummary = createGetAdminSummary(createSqliteStatsRepository(database))

  const routes: readonly Route[] = [
    { method: 'GET', path: '/platform/api/hello', handle: () => getGreeting() },
    { method: 'GET', path: '/platform/api/admin/stats', handle: () => getAdminSummary() },
  ]

  return async request => {
    const { pathname } = new URL(request.path, 'http://local-db')
    const route = routes.find(item => item.method === request.method && item.path === pathname)

    if (!route) {
      return { status: 404, body: { message: `未找到接口 ${pathname}` } }
    }

    try {
      return { status: 200, body: await route.handle() }
    } catch (error) {
      console.error(`[local-db] ${pathname} 处理失败`, error)
      return { status: 500, body: { message: error instanceof Error ? error.message : String(error) } }
    }
  }
}
