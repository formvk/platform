import { Hono } from 'hono'

import { Controller, Get, Inject, Injectable, Module, createRoot } from '..'

@Injectable()
export class UndeclaredService {}

@Controller('undeclared-provider')
export class UndeclaredProviderController {
  @Inject(UndeclaredService)
  private readonly service!: UndeclaredService

  @Get()
  ping() {
    return { hasService: Boolean(this.service) }
  }
}

@Module({ controllers: [UndeclaredProviderController] })
export class UndeclaredProviderModule {}

test('@Inject 引用的类未在 @Module.providers 声明时启动报错', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(UndeclaredProviderModule)).toThrow(
    'UndeclaredService 被 @Inject 引用，但未在模块图的 providers 中声明'
  )
})
