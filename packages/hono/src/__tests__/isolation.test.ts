import { Hono } from 'hono'
import { z } from 'zod'

import { Controller, Get, Inject, Injectable, Module, Query, createRoot } from '..'

@Injectable()
export class GoodService {}

@Controller('good')
export class GoodController {
  @Inject(GoodService)
  private readonly service!: GoodService

  @Get()
  index() {
    return { ok: Boolean(this.service) }
  }
}

@Module({ providers: [GoodService], controllers: [GoodController] })
export class GoodModule {}

/** 另一个模块图里的非法定义，不应影响 GoodModule 的挂载 */
class BrokenDependency {}

@Controller('broken')
export class BrokenController {
  @Inject(BrokenDependency)
  private readonly dep!: BrokenDependency

  @Query(z.object({ q: z.string() }))
  orphan(query: { q: string }) {
    return { ...query, hasDep: Boolean(this.dep) }
  }
}

@Module({ controllers: [BrokenController] })
export class BrokenModule {}

test('其他模块图里的非法 @Inject / 装饰器用法不会影响当前模块挂载', async () => {
  const app = new Hono()
  const root = createRoot(app, '/api')

  expect(() => root.mount(GoodModule)).not.toThrow()

  const response = await app.request('/api/good')
  expect(response.status).toBe(200)
  await expect(response.json()).resolves.toEqual({ code: 0, message: 'ok', data: { ok: true } })
})

test('非法定义在挂载到自身模块图时仍会被拦截', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(BrokenModule)).toThrow('BrokenDependency 被 @Inject 引用，但未标记 @Injectable')
})
