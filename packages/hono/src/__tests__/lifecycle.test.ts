import { Hono } from 'hono'

import type { OnModuleDestroy, OnModuleInit } from '..'
import { Container, Controller, Get, Injectable, Module, createRoot } from '..'

const events: string[] = []

@Injectable()
export class EagerService implements OnModuleInit, OnModuleDestroy {
  constructor() {
    events.push('construct')
  }

  onModuleInit() {
    events.push('init')
  }

  onModuleDestroy() {
    events.push('destroy')
  }
}

@Controller('life')
export class LifeController {
  @Get()
  index() {
    return { ok: true }
  }
}

@Module({ providers: [EagerService], controllers: [LifeController] })
export class LifeModule {}

test('启动期预热未注入的 provider，并按顺序执行 onModuleInit / onModuleDestroy', () => {
  const container = new Container()
  const app = new Hono()
  const root = createRoot(app, '/api')

  root.mount(LifeModule, container)

  // EagerService 未被控制器注入，启动时也已构造并执行 onModuleInit
  expect(events).toEqual(['construct', 'init'])

  root.unmount()
  expect(events).toEqual(['construct', 'init', 'destroy'])
})
