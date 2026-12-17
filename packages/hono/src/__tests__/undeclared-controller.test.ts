import { Hono } from 'hono'

import { Controller, Get, Module, createRoot } from '..'

@Controller('orphan')
export class OrphanController {
  @Get()
  ping() {
    return { ok: true }
  }
}

@Module({})
export class EmptyModule {}

test('控制器未在任何 @Module 的 controllers 中声明时启动报错', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(EmptyModule)).toThrow('OrphanController 未在任何 @Module 的 controllers 中声明')
})
