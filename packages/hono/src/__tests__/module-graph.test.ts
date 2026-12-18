import { Hono } from 'hono'

import { Container, Controller, Get, Injectable, Module, createRoot } from '..'

@Injectable()
export class HiddenService {}

@Controller('hidden')
export class HiddenController {
  @Get()
  ping() {
    return { ok: true }
  }
}

@Module({ controllers: [HiddenController] })
export class HiddenModule {}

test('挂载后不能通过 resolveClass 实例化模块图外的类', () => {
  const container = new Container()
  const root = createRoot(new Hono(), '/api')

  root.mount(HiddenModule, container)

  expect(() => container.resolveClass(HiddenService)).toThrow('HiddenService 未在当前模块图中声明')
})
