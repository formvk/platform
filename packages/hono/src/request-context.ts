import type { Context } from 'hono'

import type { Container, Ctor, Token } from './di'

/** 请求上下文 → 容器：由 root.mount 注册的路由中间件在请求进入时写入，随 Context 一起回收 */
const requestContainers = new WeakMap<object, Container>()

/** 把容器绑定到当前请求的 context（框架内部在每条挂载路由的第一个中间件调用） */
export function bindRequestContainer(context: Context, container: Container): void {
  requestContainers.set(context, container)
}

/**
 * 从当前请求的 context 解析依赖：容器绑定在 context 上而不是模块级变量上，
 * 因此跨 await 后依然解析到当前 app 的容器，并发请求之间也不会串容器。
 */
export function resolveFromContext<T>(context: Context, target: Token | Ctor<T>): T {
  const container = requestContainers.get(context)

  if (!container) {
    throw new Error('[di] 当前 context 未绑定容器，只能在 root.mount 挂载的路由中间件或控制器中解析依赖')
  }

  return typeof target === 'function' ? container.resolveClass(target) : container.resolve<T>(target)
}
