import type { Ctor } from '@platform/hono'
import { Container, createRoot, errorHandler, notFoundHandler } from '@platform/hono'
import { Hono } from 'hono'

import { AppModule } from './app.module'
import { createDataSourceMiddleware } from './middleware/data-source'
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
  // 请求级数据源解析必须挂在 root.mount 之前，保证所有挂载路由都先拿到 context.db；
  // 非默认数据源通过 AuthService 校验会话，容器在 root.mount 完成 values 注入后才会被请求期解析
  const dataSourceMiddleware = createDataSourceMiddleware({
    verifySession: (db, token) => container.resolveClass(AuthService).getCurrentUser(db, token),
  })
  app.use('/api/*', dataSourceMiddleware)

  const root = createRoot(app, '/api')
  root.mount(rootModule, container)
  // 启动期确认 AuthService 在当前模块图内，漏引 AuthModule 时直接失败而不是等请求时报错
  container.resolveClass(AuthService)

  return { app, root }
}
