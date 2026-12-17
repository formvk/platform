import { Hono } from 'hono'
import type { AppEnv } from 'server/shared/context'

import { Controller, Get, mountControllers } from '..'

@Controller('dup')
export class FirstController {
  @Get('same')
  same() {
    return { from: 'first' }
  }
}

@Controller('dup')
export class SecondController {
  @Get('same')
  same() {
    return { from: 'second' }
  }
}

test('重复注册同一方法 + 路径的控制器路由时启动报错', () => {
  expect(() => mountControllers(new Hono<AppEnv>(), '/api')).toThrow('路由重复：GET /api/dup/same')
})
