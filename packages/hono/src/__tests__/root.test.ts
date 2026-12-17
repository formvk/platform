import { Hono } from 'hono'

import { Controller, Get, Injectable, Module, createRoot } from '..'

const events: string[] = []

@Injectable()
export class RootService {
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

@Controller('root-demo')
export class RootDemoController {
  @Get()
  index() {
    return { ok: true }
  }
}

@Module({ providers: [RootService], controllers: [RootDemoController] })
export class RootDemoModule {}

test('unmount 后路由失效并触发 onModuleDestroy，重新 mount 可恢复', async () => {
  events.length = 0

  const app = new Hono()
  const root = createRoot(app, '/api')
  root.mount(RootDemoModule)

  const before = await app.request('/api/root-demo')
  expect(before.status).toBe(200)
  await expect(before.json()).resolves.toEqual({ code: 0, message: 'ok', data: { ok: true } })
  expect(events).toEqual(['construct', 'init'])

  root.unmount()
  expect(events).toEqual(['construct', 'init', 'destroy'])

  const after = await app.request('/api/root-demo')
  expect(after.status).toBe(404)

  // unmount 幂等
  expect(() => root.unmount()).not.toThrow()

  root.mount(RootDemoModule)
  const remounted = await app.request('/api/root-demo')
  expect(remounted.status).toBe(200)
  expect(events).toEqual(['construct', 'init', 'destroy', 'construct', 'init'])
})

test('已挂载时再次 mount 报错，需先 unmount', () => {
  const root = createRoot(new Hono(), '/api')
  root.mount(RootDemoModule)

  expect(() => root.mount(RootDemoModule)).toThrow('已挂载模块，请先 unmount')
})

test('未命中的请求与非挂载路径交回父应用处理', async () => {
  const app = new Hono()
  const root = createRoot(app, '/api')
  root.mount(RootDemoModule)
  app.get('/api/fallback', context => context.text('fallback'))
  app.get('/other', context => context.text('other'))

  const fallback = await app.request('/api/fallback')
  expect(fallback.status).toBe(200)
  expect(await fallback.text()).toBe('fallback')

  const other = await app.request('/other')
  expect(other.status).toBe(200)
  expect(await other.text()).toBe('other')
})
