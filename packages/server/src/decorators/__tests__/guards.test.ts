import { Hono } from 'hono'
import type { AppEnv } from 'server/shared/context'
import { z } from 'zod'

import { Body, Controller, Get, mountControllers } from '..'

@Controller('guard')
export class GuardController {
  @Get('bad')
  @Body(z.object({ title: z.string() }))
  bad() {
    return { ok: true }
  }
}

test('@Body 用在 GET 上会在挂载时报错并提示改用 @Query', () => {
  expect(() => mountControllers(new Hono<AppEnv>(), '/api')).toThrow('请改用 @Query')
})
