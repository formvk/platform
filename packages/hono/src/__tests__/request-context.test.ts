import { Hono } from 'hono'

import { Container, Controller, Get, Inject, Injectable, Module, Use, createRoot, resolveFromContext } from '..'

@Injectable()
export class AsyncService {
  value() {
    return 'real'
  }
}

export class FakeAsyncService extends AsyncService {
  override value() {
    return 'override'
  }
}

@Controller('async-context')
export class AsyncContextController {
  @Inject(AsyncService)
  private readonly service!: AsyncService

  @Get()
  @Use(async (context, next) => {
    await Promise.resolve()
    context.header('x-resolved-after-await', resolveFromContext(context, AsyncService).value())
    await next()
  })
  index() {
    return { value: this.service.value() }
  }
}

@Module({ providers: [AsyncService], controllers: [AsyncContextController] })
export class AsyncContextModule {}

test('中间件跨 await 后通过 resolveFromContext 解析到当前 app 容器的实例', async () => {
  const container = new Container()
  container.provide(AsyncService, new FakeAsyncService())
  const app = new Hono()
  createRoot(app, '/api').mount(AsyncContextModule, container)

  const response = await app.request('/api/async-context')

  expect(response.status).toBe(200)
  expect(response.headers.get('x-resolved-after-await')).toBe('override')
  await expect(response.json()).resolves.toEqual({ code: 0, message: 'ok', data: { value: 'override' } })
})

test('并发请求各自解析到自己的容器，不共享模块级活动容器', async () => {
  const overridden = new Hono()
  const overrideContainer = new Container()
  overrideContainer.provide(AsyncService, new FakeAsyncService())
  createRoot(overridden, '/api').mount(AsyncContextModule, overrideContainer)

  const plain = new Hono()
  createRoot(plain, '/api').mount(AsyncContextModule)

  const [overrideResponse, plainResponse] = await Promise.all([
    overridden.request('/api/async-context'),
    plain.request('/api/async-context'),
  ])

  expect(overrideResponse.headers.get('x-resolved-after-await')).toBe('override')
  await expect(overrideResponse.json()).resolves.toMatchObject({ data: { value: 'override' } })
  expect(plainResponse.headers.get('x-resolved-after-await')).toBe('real')
  await expect(plainResponse.json()).resolves.toMatchObject({ data: { value: 'real' } })
})
