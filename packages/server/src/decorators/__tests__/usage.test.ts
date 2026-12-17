import { Hono } from 'hono'
import type { AppEnv } from 'server/shared/context'

import { Controller, Get, Use, mountControllers } from '..'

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

test('@Use 用在非路由方法上时启动报错', () => {
  expect(() => mountControllers(new Hono<AppEnv>(), '/api')).toThrow('@Use 只能用在 @Controller 的路由方法上')
})
