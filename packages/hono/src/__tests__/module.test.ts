import { Controller, Get, Injectable, Module } from '..'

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
