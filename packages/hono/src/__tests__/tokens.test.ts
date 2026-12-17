import { Hono } from 'hono'

import { Controller, Get, Inject, Module, createRoot } from '..'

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

@Module({ controllers: [MissingTokenController] })
export class MissingTokenModule {}

test('@Inject 引用未注册的 Symbol 依赖时启动报错', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(MissingTokenModule)).toThrow('Symbol(MissingToken) 未注册')
})
