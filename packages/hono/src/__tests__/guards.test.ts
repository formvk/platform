import { Hono } from 'hono'
import { z } from 'zod'

import { Body, Controller, Form, Get, Module, Post, createRoot } from '..'

@Controller('guard')
export class BadBodyController {
  @Get('bad')
  @Body(z.object({ title: z.string() }))
  bad() {
    return { ok: true }
  }
}

@Module({ controllers: [BadBodyController] })
export class BadBodyModule {}

@Controller('guard')
export class BadFormController {
  @Get('bad-form')
  @Form(z.object({ title: z.string() }))
  badForm() {
    return { ok: true }
  }
}

@Module({ controllers: [BadFormController] })
export class BadFormModule {}

@Controller('guard')
export class BothBodyAndFormController {
  @Post('both')
  @Body(z.object({ title: z.string() }))
  @Form(z.object({ title: z.string() }))
  both() {
    return { ok: true }
  }
}

@Module({ controllers: [BothBodyAndFormController] })
export class BothBodyAndFormModule {}

test('@Body 用在 GET 上会在挂载时报错并提示改用 @Query', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(BadBodyModule)).toThrow('请改用 @Query')
})

test('@Form 用在 GET 上会在挂载时报错', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(BadFormModule)).toThrow('不能使用 @Body / @Form')
})

test('@Body 与 @Form 同时使用会在挂载时报错', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(BothBodyAndFormModule)).toThrow('@Body 与 @Form 不能同时使用')
})
