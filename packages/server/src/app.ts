import type { Ctor } from '@platform/hono'
import { Container, createRoot, errorHandler, notFoundHandler } from '@platform/hono'
import { Hono } from 'hono'

import { AppModule } from './app.module'
import { createSessionMiddleware } from './middleware/session'
import { AuthService } from './modules/auth/auth.service'
import type { AppEnv } from './shared/context'

/**
 * 与运行时无关的 Hono 应用：只依赖 Web 标准的 Request / Response 与 PGlite，
 * Node 侧用 @hono/node-server 挂载，浏览器侧直接调用 app.fetch。
 * 控制器用 @Controller / @Get 等装饰器声明，createRoot 创建根路由并从根模块沿 imports 收集模块图挂载；
 * 每次调用默认新建独立容器，需要覆盖依赖时传入 new Container() 并在其上 provide。
 */
export function createServerApp(container: Container = new Container(), rootModule: Ctor<unknown> = AppModule) {
  const app = new Hono<AppEnv>()

  app.onError(errorHandler)
  app.notFound(notFoundHandler)
  // 全局会话中间件必须挂在 root.mount 之前：打开全局库并写入 context.globalDb / context.user
  app.use(
    '/api/*',
    createSessionMiddleware({
      verifySession: (db, token) => container.resolveClass(AuthService).getCurrentUser(db, token),
    })
  )

  const root = createRoot(app, '/api')
  root.mount(rootModule, container)
  // 启动期确认 AuthService 在当前模块图内，漏引 AuthModule 时直接失败而不是等请求时报错
  container.resolveClass(AuthService)

  return { app, root }
}
