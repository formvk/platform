import { Hono } from 'hono'
import type { AppEnv } from 'server/shared/context'

import { Controller, Get, Inject, mountControllers } from '..'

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

test('@Inject 引用未标记 @Injectable 的类时启动报错', () => {
  expect(() => mountControllers(new Hono<AppEnv>(), '/api')).toThrow('MissingDep 被 @Inject 引用，但未标记 @Injectable')
})
