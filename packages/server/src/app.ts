import { Hono } from 'hono'

import './app.module'
import { mountControllers } from './decorators'
import { errorHandler } from './middleware/error'
import type { AppEnv } from './shared/context'

/**
 * 与运行时无关的 Hono 应用：只依赖 Web 标准的 Request / Response 与 PGlite，
 * Node 侧用 @hono/node-server 挂载，浏览器侧直接调用 app.fetch。
 * 控制器用 @Controller / @Get 等装饰器声明，mountControllers 统一解析并挂载。
 */
export function createServerApp(): Hono<AppEnv> {
  const app = new Hono<AppEnv>()

  app.onError(errorHandler)
  mountControllers(app, '/api')

  return app
}
