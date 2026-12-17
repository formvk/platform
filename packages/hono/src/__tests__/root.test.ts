import { Hono } from 'hono'
import type { Context } from 'hono'

import { Controller, Get, Module, createRoot } from '..'

interface TestEnv {
  Variables: {
    user: string
  }
}

@Controller('root-demo')
export class RootDemoController {
  @Get()
  index(context: Context<TestEnv>) {
    return { user: context.get('user') }
  }
}

@Module({ controllers: [RootDemoController] })
export class RootDemoModule {}

test('路由直接挂在父应用上，父级中间件的上下文与响应头对控制器生效', async () => {
  const app = new Hono<TestEnv>()
  app.use('/api/*', async (context, next) => {
    context.set('user', 'alice')
    context.header('x-parent', 'yes')
    await next()
  })

  createRoot(app, '/api').mount(RootDemoModule)

  const response = await app.request('/api/root-demo')

  expect(response.status).toBe(200)
  expect(response.headers.get('x-parent')).toBe('yes')
  await expect(response.json()).resolves.toEqual({ code: 0, message: 'ok', data: { user: 'alice' } })
})

test('已挂载时再次 mount 报错', () => {
  const root = createRoot(new Hono(), '/api')
  root.mount(RootDemoModule)

  expect(() => root.mount(RootDemoModule)).toThrow('已挂载模块，不能重复 mount')
})

test('根路由与父应用其他路由共存，未命中时由父应用返回 404', async () => {
  const app = new Hono()
  createRoot(app, '/api').mount(RootDemoModule)
  app.get('/other', context => context.text('other'))

  const other = await app.request('/other')
  expect(other.status).toBe(200)
  expect(await other.text()).toBe('other')

  const missing = await app.request('/api/missing')
  expect(missing.status).toBe(404)
})
