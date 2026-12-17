import { Hono } from 'hono'

import { Controller, Get, Module, createRoot } from '..'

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

@Module({ controllers: [FirstController, SecondController] })
export class DupModule {}

test('重复注册同一方法 + 路径的控制器路由时启动报错', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(DupModule)).toThrow('路由重复：GET /api/dup/same')
})
