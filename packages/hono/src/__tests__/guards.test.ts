import { Hono } from 'hono'
import { z } from 'zod'

import { Body, Controller, Get, Module, createRoot } from '..'

@Controller('guard')
export class GuardController {
  @Get('bad')
  @Body(z.object({ title: z.string() }))
  bad() {
    return { ok: true }
  }
}

@Module({ controllers: [GuardController] })
export class GuardModule {}

test('@Body 用在 GET 上会在挂载时报错并提示改用 @Query', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(GuardModule)).toThrow('请改用 @Query')
})
