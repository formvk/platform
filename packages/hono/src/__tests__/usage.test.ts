import { Hono } from 'hono'

import { Controller, Get, Module, Use, createRoot } from '..'

@Controller('usage')
export class UsageController {
  @Get()
  index() {
    return { ok: true }
  }

  // 没有路由装饰器，方法级 @Use 不应写在这里
  @Use(async (_context, next) => {
    await next()
  })
  orphan() {
    return { orphan: true }
  }
}

@Module({ controllers: [UsageController] })
export class UsageModule {}

test('@Use 用在非路由方法上时启动报错', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(UsageModule)).toThrow('@Use 只能用在 @Controller 的路由方法上')
})
