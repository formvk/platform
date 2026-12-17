import { Hono } from 'hono'
import type { AppEnv } from 'server/shared/context'

import { Controller, Get, Inject, mountControllers } from '..'

const MissingToken = Symbol('MissingToken')

@Controller('missing-token')
export class MissingTokenController {
  @Inject(MissingToken)
  private readonly value!: unknown

  @Get()
  ping() {
    return { hasValue: Boolean(this.value) }
  }
}

test('@Inject 引用未注册的 Symbol 依赖时启动报错', () => {
  expect(() => mountControllers(new Hono<AppEnv>(), '/api')).toThrow('Symbol(MissingToken) 未注册')
})
