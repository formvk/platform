import { Hono } from 'hono'
import type { Env, MiddlewareHandler } from 'hono'

import type { Ctor } from './di'
import { Container, collectModuleGraph, isDeclaredController, runInContainer, validateDependencies } from './di'
import { errorHandler } from './error'
import { ok } from './http'
import { controllerMiddlewares, controllers, joinPath, methodInputs, methodMiddlewares } from './route-state'

/** 路由是运行期拼出来的，Hono 的 variadic 泛型推不出具体路径，这里只保留最小必要签名 */
type RouteRegistrar = (method: string, path: string, ...handlers: MiddlewareHandler[]) => void

const INPUT_LABELS = { body: '@Body', query: '@Query' } as const

/** 子应用未命中路由时的内部标记，dispatch 据此把请求交回父应用继续匹配 */
const MISS_HEADER = 'x-platform-root-miss'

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

/** 子应用：controller 抛出的错误由统一 errorHandler 映射，未命中时用内部标记通知 dispatch 回落 */
function createChildApp(): Hono {
  const child = new Hono()

  child.onError(errorHandler)
  child.notFound(() => new Response(null, { status: 404, headers: { [MISS_HEADER]: '1' } }))

  return child
}

/** 在子应用上按模块图挂载控制器：只挂可达 controllers、只预热可达 providers、只应用可达 values */
function mountModule(app: Hono, base: string, rootModule: Ctor<unknown>, container: Container): void {
  const graph = collectModuleGraph(rootModule)

  container.applyValues(graph.values)
  validateDependencies(container, graph.providers)
  assertDecoratorUsage()
  assertControllersDeclared()
  eagerInstantiate(container, graph.providers)

  const register = app.on as unknown as RouteRegistrar
  const registeredRoutes = new Map<string, string>()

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

      register(
        method,
        fullPath,
        ...middlewares.map(middleware => bindContainer(container, middleware)),
        async (context, next) => {
          // 入参按装饰器书写顺序排在前面，之后依次是 context 与 next
          const args = await Promise.all(inputs.map(input => input.load(context)))
          const result = await runInContainer(container, () => instance[key](...args, context, next))

          // 控制器只返回业务数据，信封与状态码在这里统一处理；undefined 归一为 null，避免序列化时丢掉 data 字段
          return context.json(ok(result ?? null))
        }
      )
    }
  }

  // 所有 provider / controller 实例化完成后统一触发 onModuleInit
  container.init()
}

export interface Root {
  /** 归一后的基础路径，如 /api */
  readonly base: string
  /** 挂载根模块（沿 imports 收集模块图），同一个 root 同一时间只能挂一个模块，需先 unmount */
  mount(rootModule: Ctor<unknown>, container?: Container): void
  /** 卸载已挂载的路由并销毁容器；未挂载时为空操作 */
  unmount(): void
}

interface Mounted {
  app: Hono
  container: Container
}

/**
 * 创建根路由：首次 mount 成功后在 app 上注册固定前缀入口，路由放到内部子应用里，
 * unmount 只需丢弃子应用并销毁容器，之后可以再次 mount。
 */
export function createRoot<E extends Env>(app: Hono<E>, base: string): Root {
  const prefix = joinPath(base)
  const register = app.on as unknown as RouteRegistrar
  let mounted: Mounted | null = null
  let dispatched = false

  const dispatch: MiddlewareHandler = async (context, next) => {
    if (!mounted) {
      await next()
      return
    }

    const response = await mounted.app.fetch(context.req.raw, context.env)

    // 子应用没有命中路由时交回父应用，避免挡住同前缀的其他路由
    if (response.headers.has(MISS_HEADER)) {
      await next()
      return
    }

    return response
  }

  return {
    base: prefix,
    mount(rootModule, container = new Container()) {
      if (mounted) {
        throw new Error(`[root] ${prefix} 已挂载模块，请先 unmount()`)
      }

      const child = createChildApp()
      mountModule(child, prefix, rootModule, container)
      mounted = { app: child, container }

      // 首次挂载成功后再注册入口，保证之前声明的全局中间件仍排在 dispatch 前面
      if (!dispatched) {
        for (const path of new Set([prefix, joinPath(prefix, '*')])) {
          register('ALL', path, dispatch)
        }
        dispatched = true
      }
    },
    unmount() {
      if (!mounted) {
        return
      }

      const current = mounted
      mounted = null
      current.container.destroy()
    },
  }
}
