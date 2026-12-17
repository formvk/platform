import { Hono } from 'hono'

import { Controller, Get, Injectable, Module, createRoot, forwardRef } from '..'

class PlainService {}

@Injectable()
class ValidService {}

@Controller('mod')
class ValidController {
  @Get()
  index() {
    return { ok: true }
  }
}

class PlainController {}

@Module({})
export class BaseModule {}

test('@Module 的 providers 必须标记 @Injectable', () => {
  class Target {}
  expect(() => Module({ providers: [PlainService] })(Target)).toThrow('PlainService 未标记 @Injectable')
})

test('@Module 的 controllers 必须标记 @Controller', () => {
  class Target {}
  expect(() => Module({ controllers: [PlainController] })(Target)).toThrow('PlainController 未标记 @Controller')
})

test('@Module 的 imports 必须先用 @Module 声明', () => {
  class Target {}
  expect(() => Module({ imports: [PlainService] })(Target)).toThrow('PlainService 必须先用 @Module 声明')
})

test('@Module 声明合法时通过', () => {
  class Target {}
  expect(() =>
    Module({ imports: [BaseModule], providers: [ValidService], controllers: [ValidController] })(Target)
  ).not.toThrow()
})

/** 模拟模块间循环引用：声明时目标模块还未完成 @Module 声明，通过 forwardRef 延迟解析 */
@Module({ imports: [forwardRef(() => DeferredModule)] })
export class DeferredRootModule {}

@Module({})
export class DeferredModule {}

@Module({ imports: [forwardRef(() => PlainService)] })
export class BrokenRefModule {}

test('@Module imports 支持 forwardRef，延迟到模块图收集阶段解析', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(DeferredRootModule)).not.toThrow()
})

test('forwardRef 指向的模块未声明时在挂载阶段报错', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(BrokenRefModule)).toThrow('PlainService 未用 @Module 声明')
})
