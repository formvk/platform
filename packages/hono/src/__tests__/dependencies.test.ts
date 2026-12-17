import { Hono } from 'hono'

import { Controller, Get, Inject, Module, createRoot } from '..'

/** 没有 @Injectable 的类被 @Inject 引用 */
class MissingDep {}

@Controller('missing')
export class MissingDepController {
  @Inject(MissingDep)
  private readonly dep!: MissingDep

  @Get()
  ping() {
    return { hasDep: Boolean(this.dep) }
  }
}

@Module({ controllers: [MissingDepController] })
export class MissingDepModule {}

test('@Inject 引用未标记 @Injectable 的类时启动报错', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(MissingDepModule)).toThrow('MissingDep 被 @Inject 引用，但未标记 @Injectable')
})
