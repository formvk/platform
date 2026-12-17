import type { Env, Hono, MiddlewareHandler } from 'hono'

import type { Ctor } from './di'
import { Container, collectModuleGraph, isDeclaredController, runInContainer, validateDependencies } from './di'
import { ok } from './http'
import { controllerMiddlewares, controllers, joinPath, methodInputs, methodMiddlewares } from './route-state'

/** 路由是运行期拼出来的，Hono 的 variadic 泛型推不出具体路径，这里只保留最小必要签名 */
type RouteRegistrar = (method: string, path: string, ...handlers: MiddlewareHandler[]) => void

const INPUT_LABELS = { body: '@Body', query: '@Query' } as const

/** @Body / @Query / @Use 只能用在带路由的 @Controller 方法上，用错位置在启动时直接报错 */
function assertDecoratorUsage(): void {
  const handlers = new Set<Function>()

  for (const { routes } of controllers.values()) {
    for (const { handler } of routes) {
      handlers.add(handler)
    }
  }

  for (const [handler, inputs] of methodInputs) {
    if (!handlers.has(handler)) {
      const labels = inputs.map(input => INPUT_LABELS[input.source]).join('、')
      throw new Error(`[router] ${labels} 只能用在 @Controller 的路由方法上：${handler.name}`)
    }
  }

  for (const handler of methodMiddlewares.keys()) {
    if (!handlers.has(handler)) {
      throw new Error(`[router] @Use 只能用在 @Controller 的路由方法上：${handler.name}`)
    }
  }
}

/** 把中间件绑定到所属容器：中间件里同步调用 resolveClass 时解析到当前 app 的实例 */
function bindContainer(container: Container, middleware: MiddlewareHandler): MiddlewareHandler {
  return (context, next) => runInContainer(container, () => middleware(context, next))
}

/** 已注册控制器必须在某个 @Module 的 controllers 中声明，避免声明了 @Controller 却忘记写进模块 */
function assertControllersDeclared(): void {
  for (const controller of controllers.keys()) {
    if (!isDeclaredController(controller)) {
      throw new Error(`[router] ${controller.name} 未在任何 @Module 的 controllers 中声明`)
    }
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

  container.applyValues(graph.values)
  validateDependencies(container, graph.providers)
  assertDecoratorUsage()
  assertControllersDeclared()
  eagerInstantiate(container, graph.providers)

  const registeredRoutes = new Map<string, string>()
  const pending: PendingRoute[] = []

  for (const target of graph.controllers) {
    const record = controllers.get(target)

    if (!record) {
      continue
    }

    const { prefix, routes } = record
    const instance = container.resolveClass(target) as Record<string, (...args: unknown[]) => unknown>

    for (const { method, path, key, handler } of routes) {
      const inputs = methodInputs.get(handler) ?? []
      // 控制器级中间件在前，方法级中间件在后，最后才是路由处理函数
      const middlewares = [...(controllerMiddlewares.get(target) ?? []), ...(methodMiddlewares.get(handler) ?? [])]

      // GET / DELETE 没有请求体，误用 @Body 会在启动时直接暴露
      if (inputs.some(input => input.source === 'body') && (method === 'GET' || method === 'DELETE')) {
        throw new Error(`[router] ${target.name}.${key} 是 ${method} 请求，请改用 @Query`)
      }

      const fullPath = joinPath(base, prefix, path)
      const routeKey = `${method} ${fullPath}`
      const existing = registeredRoutes.get(routeKey)

      if (existing) {
        throw new Error(`[router] 路由重复：${routeKey}（${existing} 与 ${target.name}.${key}）`)
      }

      registeredRoutes.set(routeKey, `${target.name}.${key}`)

      const routeHandler: MiddlewareHandler = async (context, next) => {
        // 入参按装饰器书写顺序排在前面，之后依次是 context 与 next
        const args = await Promise.all(inputs.map(input => input.load(context)))
        const result = await runInContainer(container, () => instance[key](...args, context, next))

        // 控制器只返回业务数据，信封与状态码在这里统一处理；undefined 归一为 null，避免序列化时丢掉 data 字段
        return context.json(ok(result ?? null))
      }

      pending.push({
        method,
        fullPath,
        handlers: [...middlewares.map(middleware => bindContainer(container, middleware)), routeHandler],
      })
    }
  }

  // 全部校验通过后再注册路由，避免中途抛错留下半截路由
  const register = app.on as unknown as RouteRegistrar

  for (const { method, fullPath, handlers } of pending) {
    register(method, fullPath, ...handlers)
  }

  // 所有 provider / controller 实例化完成后统一触发 onModuleInit
  container.init()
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

      mountModule(app, prefix, rootModule, container)
      mounted = true
    },
  }
}
