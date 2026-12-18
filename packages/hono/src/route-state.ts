import type { Context, MiddlewareHandler } from 'hono'

import type { Ctor } from './di'

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface RouteRecord {
  method: HttpMethod
  path: string
  key: string
  handler: Function
}

export interface ControllerRecord {
  prefix: string
  routes: RouteRecord[]
}

/** 方法级入参声明：挂载时按顺序解析，依次作为控制器方法最前面的参数 */
export interface MethodInput {
  source: 'body' | 'form' | 'query' | 'param'
  load: (context: Context) => Promise<unknown>
}

/** @Get / @Post 等标记的方法 → 路由信息 */
export const methodRoutes = new WeakMap<Function, { method: HttpMethod; path: string }>()

/** @Body / @Form / @Query / @Param 标记的方法 → 入参解析器，按装饰器书写顺序排列 */
export const methodInputs = new WeakMap<Function, MethodInput[]>()

/** 控制器 → 控制器级中间件（@Use） */
export const controllerMiddlewares = new WeakMap<Ctor<unknown>, MiddlewareHandler[]>()

/** 方法 → 方法级中间件（@Use 写在方法上，只作用于该路由） */
export const methodMiddlewares = new WeakMap<Function, MiddlewareHandler[]>()

/** 已声明前缀与路由表的控制器，@Controller 写入，createRoot 挂载时读取；弱引用键避免持有动态类 */
export const controllers = new WeakMap<Ctor<unknown>, ControllerRecord>()

/** /api + /admin + /stats → /api/admin/stats，空段自动忽略 */
export function joinPath(...parts: string[]): string {
  const segments = parts.flatMap(part => part.split('/')).filter(Boolean)
  return `/${segments.join('/')}`
}
