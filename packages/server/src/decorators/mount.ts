import type { Hono, MiddlewareHandler } from 'hono'
import type { AppEnv } from 'server/shared/context'
import { ok } from 'server/shared/http'

import { Container, runInContainer, validateDependencies } from './di'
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

/** 按 @Controller 前缀 + 方法装饰器路径把控制器挂到 Hono，实例由传入的容器装配（默认每次新建独立容器） */
export function mountControllers(app: Hono<AppEnv>, base: string, container: Container = new Container()): void {
  validateDependencies(container)
  assertDecoratorUsage()

  const register = app.on as unknown as RouteRegistrar
  const registeredRoutes = new Map<string, string>()

  for (const [target, { prefix, routes }] of controllers) {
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
}
