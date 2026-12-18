import { Hono } from 'hono'

import { Controller, Get, Module, createRoot } from '..'

@Controller('dup')
export class FirstController {
  @Get('same')
  same() {
    return { from: 'first' }
  }
}

@Controller('dup')
export class SecondController {
  @Get('same')
  same() {
    return { from: 'second' }
  }
}

@Module({ controllers: [FirstController, SecondController] })
export class DupModule {}

test('重复注册同一方法 + 路径的控制器路由时启动报错', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(DupModule)).toThrow('路由重复：GET /api/dup/same')
})

@Controller('same-controller')
export class SameController {
  @Get('/test')
  first() {
    return { from: 'first' }
  }

  @Get('test')
  second() {
    return { from: 'second' }
  }
}

@Module({ controllers: [SameController] })
export class SameControllerModule {}

test('同一控制器内多个方法声明相同路径时启动报错，且忽略前导斜杠差异', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(SameControllerModule)).toThrow('路由重复：GET /api/same-controller/test')
})

@Controller('param-conflict')
export class ParamConflictController {
  @Get(':id')
  byId() {
    return { from: 'id' }
  }

  @Get(':name')
  byName() {
    return { from: 'name' }
  }
}

@Module({ controllers: [ParamConflictController] })
export class ParamConflictModule {}

test('参数名不同但路由模式相同的路由启动时报错', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(ParamConflictModule)).toThrow('路由重复：GET /api/param-conflict/:name')
})

@Controller('regex')
export class RegexController {
  @Get(':id{[0-9]+}')
  numeric() {
    return { from: 'numeric' }
  }

  @Get(':name{[a-z]+}')
  alpha() {
    return { from: 'alpha' }
  }
}

@Module({ controllers: [RegexController] })
export class RegexModule {}

test('参数正则约束不同的路由不算重复', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(RegexModule)).not.toThrow()
})
