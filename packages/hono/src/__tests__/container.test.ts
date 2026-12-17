import { Hono } from 'hono'

import { Container, Controller, Get, Inject, Injectable, Module, createRoot } from '..'

@Injectable()
export class CounterService {
  private count = 0

  next() {
    this.count += 1
    return this.count
  }
}

@Controller('counter')
export class CounterController {
  @Inject(CounterService)
  private readonly counter!: CounterService

  @Get()
  index() {
    return { count: this.counter.next() }
  }
}

@Module({ providers: [CounterService], controllers: [CounterController] })
export class CounterModule {}

class FakeCounter extends CounterService {
  override next() {
    return 42
  }
}

test('默认情况下每次挂载使用独立容器，单例互不影响', async () => {
  const first = new Hono()
  const second = new Hono()
  createRoot(first, '/api').mount(CounterModule)
  createRoot(second, '/api').mount(CounterModule)

  const firstOne = await first.request('/api/counter')
  await expect(firstOne.json()).resolves.toMatchObject({ data: { count: 1 } })

  const firstTwo = await first.request('/api/counter')
  await expect(firstTwo.json()).resolves.toMatchObject({ data: { count: 2 } })

  // 第二个 app 使用自己的容器，计数从 1 重新开始
  const secondOne = await second.request('/api/counter')
  await expect(secondOne.json()).resolves.toMatchObject({ data: { count: 1 } })
})

test('传入独立容器并 provide 可覆盖依赖，不影响其他容器', async () => {
  const container = new Container()
  container.provide(CounterService, new FakeCounter())

  const app = new Hono()
  createRoot(app, '/api').mount(CounterModule, container)

  const response = await app.request('/api/counter')
  await expect(response.json()).resolves.toMatchObject({ data: { count: 42 } })
})
