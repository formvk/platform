import type { Env, Hono, MiddlewareHandler } from 'hono'

import type { Ctor } from './di'
import { Container, collectModuleGraph, validateDependencies } from './di'
import { ok } from './http'
import { bindRequestContainer } from './request-context'
import {
  controllerMiddlewares,
  controllers,
  joinPath,
  methodInputs,
  methodMiddlewares,
  methodRoutes,
  routeConflictKey,
} from './route-state'

/** 路由是运行期拼出来的，Hono 的 variadic 泛型推不出具体路径，这里只保留最小必要签名 */
type RouteRegistrar = (method: string, path: string, ...handlers: MiddlewareHandler[]) => void

const INPUT_LABELS = { body: '@Body', form: '@Form', query: '@Query', param: '@Param' } as const

/** @Body / @Query / @Use 只能用在带路由的 @Controller 方法上：只扫描当前模块图可达控制器，避免跨模块图误报 */
function assertControllerDecoratorUsage(target: Ctor<unknown>): void {
  const prototype = target.prototype as Record<string, unknown>

  for (const key of Object.getOwnPropertyNames(prototype)) {
    const handler = prototype[key]

    if (typeof handler !== 'function' || methodRoutes.has(handler)) {
      continue
    }

    const inputs = methodInputs.get(handler)

    if (inputs?.length) {
      const labels = inputs.map(input => INPUT_LABELS[input.source]).join('、')
      throw new Error(`[router] ${labels} 只能用在 @Controller 的路由方法上：${handler.name}`)
    }

    if (methodMiddlewares.has(handler)) {
      throw new Error(`[router] @Use 只能用在 @Controller 的路由方法上：${handler.name}`)
    }
  }
}

/** 每条挂载路由的第一个中间件：把容器绑定到当前请求上下文，供中间件/控制器跨 await 解析依赖 */
function bindRequestRoute(container: Container): MiddlewareHandler {
  return async (context, next) => {
    bindRequestContainer(context, container)
    await next()
  }
}

/** 启动预热：只实例化模块图可达的 providers，未注入的 provider 也能在启动期暴露构造错误 */
function eagerInstantiate(container: Container, providers: Set<Ctor<unknown>>): void {
  for (const provider of providers) {
    container.resolveClass(provider)
  }
}

interface PendingRoute {
  method: string
  fullPath: string
  handlers: MiddlewareHandler[]
}

/** 按模块图直接往 app 注册控制器路由：只挂可达 controllers、只预热可达 providers、只应用可达 values */
function mountModule<E extends Env>(app: Hono<E>, base: string, rootModule: Ctor<unknown>, container: Container): void {
  const graph = collectModuleGraph(rootModule)

  container.restrictToModuleGraph(graph)
  container.applyValues(graph.values)
  validateDependencies(container, graph)

  for (const target of graph.controllers) {
    assertControllerDecoratorUsage(target)
  }

  eagerInstantiate(container, graph.providers)

  const registeredRoutes = new Map<string, string>()
  const pending: PendingRoute[] = []

  for (const target of graph.controllers) {
    const record = controllers.get(target)

    if (!record) {
      throw new Error(`[router] ${target.name} 未标记 @Controller`)
    }

    const { prefix, routes } = record
    const instance = container.resolveClass(target) as Record<string, (...args: unknown[]) => unknown>

    for (const { method, path, key, handler } of routes) {
      const inputs = methodInputs.get(handler) ?? []
      // 控制器级中间件在前，方法级中间件在后，最后才是路由处理函数
      const middlewares = [...(controllerMiddlewares.get(target) ?? []), ...(methodMiddlewares.get(handler) ?? [])]

      const hasBody = inputs.some(input => input.source === 'body' || input.source === 'form')

      // GET / DELETE 没有请求体，误用 @Body / @Form 会在启动时直接暴露
      if (hasBody && (method === 'GET' || method === 'DELETE')) {
        throw new Error(`[router] ${target.name}.${key} 是 ${method} 请求，不能使用 @Body / @Form，请改用 @Query`)
      }

      if (inputs.some(input => input.source === 'body') && inputs.some(input => input.source === 'form')) {
        throw new Error(`[router] ${target.name}.${key} 上 @Body 与 @Form 不能同时使用`)
      }

      const fullPath = joinPath(base, prefix, path)
      const routeKey = routeConflictKey(method, fullPath)
      const existing = registeredRoutes.get(routeKey)

      if (existing) {
        throw new Error(`[router] 路由重复：${method} ${fullPath}（${existing} 与 ${target.name}.${key}）`)
      }

      registeredRoutes.set(routeKey, `${target.name}.${key}`)

      const routeHandler: MiddlewareHandler = async (context, next) => {
        // 入参按装饰器书写顺序排在前面，之后依次是 context 与 next
        const args = await Promise.all(inputs.map(input => input.load(context)))
        const result = await instance[key](...args, context, next)

        // 允许直接返回 Hono Response（文件下载、流式响应、SSE 等），不再套统一信封
        if (result instanceof Response) {
          return result
        }

        // 控制器只返回业务数据，信封与状态码在这里统一处理；undefined 归一为 null，避免序列化时丢掉 data 字段
        return context.json(ok(result ?? null))
      }

      pending.push({
        method,
        fullPath,
        handlers: [bindRequestRoute(container), ...middlewares, routeHandler],
      })
    }
  }

  // 所有 provider / controller 实例化完成后、注册路由前统一触发 onModuleInit，
  // 这样初始化失败时不会在 app 上留下已注册路由
  container.init()

  const register = app.on as unknown as RouteRegistrar

  for (const { method, fullPath, handlers } of pending) {
    register(method, fullPath, ...handlers)
  }
}

export interface Root {
  /** 归一后的基础路径，如 /api */
  readonly base: string
  /** 挂载根模块（沿 imports 收集模块图），直接在 app 上注册路由；同一个 root 只能 mount 一次 */
  mount(rootModule: Ctor<unknown>, container?: Container): void
}

/**
 * 创建根路由：mount 时直接把路由注册到当前 app，与父应用共享中间件链、
 * 请求上下文（context.set / header / executionCtx）以及 Hono 配置与错误处理。
 */
export function createRoot<E extends Env>(app: Hono<E>, base: string): Root {
  const prefix = joinPath(base)
  let mounted = false

  return {
    base: prefix,
    mount(rootModule, container = new Container()) {
      if (mounted) {
        throw new Error(`[root] ${prefix} 已挂载模块，不能重复 mount`)
      }

      try {
        mountModule(app, prefix, rootModule, container)
      } catch (error) {
        // 挂载失败时销毁本次已实例化的对象，避免 onModuleDestroy 不触发、资源泄漏
        try {
          container.destroy()
        } catch (cleanupError) {
          console.error('[root] 挂载失败后清理容器出错', cleanupError)
        }
        throw error
      }

      mounted = true
    },
  }
}
