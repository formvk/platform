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

test('@Module 的 providers 必须标记 @Injectable', () => {
  class Target {}
  expect(() => Module({ providers: [PlainService] })(Target)).toThrow('PlainService 未标记 @Injectable')
})

test('@Module 的 controllers 必须标记 @Controller', () => {
  class Target {}
  expect(() => Module({ controllers: [PlainController] })(Target)).toThrow('PlainController 未标记 @Controller')
})

test('@Module 声明合法时通过', () => {
  class Target {}
  expect(() => Module({ providers: [ValidService], controllers: [ValidController] })(Target)).not.toThrow()
})
