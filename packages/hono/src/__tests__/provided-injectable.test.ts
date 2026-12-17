import { Hono } from 'hono'

import { Controller, Get, Inject, Module, createRoot, provide } from '..'

class ProvidedDep {}

@Controller('provided')
export class ProvidedController {
  @Inject(ProvidedDep)
  private readonly dep!: ProvidedDep

  @Get()
  ping() {
    return { hasDep: Boolean(this.dep) }
  }
}

@Module({ controllers: [ProvidedController] })
export class ProvidedModule {}

test('provide 过的未标记类不会被当成 @Injectable 声明', () => {
  provide(ProvidedDep, new ProvidedDep())
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(ProvidedModule)).toThrow('ProvidedDep 被 @Inject 引用，但未标记 @Injectable')
})
