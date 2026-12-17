import { Hono } from 'hono'

import { Controller, Get, Injectable, Module, createRoot } from '..'

const constructed: string[] = []

@Injectable()
export class ReachableService {
  constructor() {
    constructed.push('reachable')
  }
}

@Injectable()
export class OrphanService {
  constructor() {
    constructed.push('orphan')
  }
}

@Controller('included')
export class IncludedController {
  @Get()
  index() {
    return { ok: true }
  }
}

@Controller('orphan')
export class OrphanController {
  @Get()
  index() {
    return { ok: true }
  }
}

@Module({ providers: [ReachableService], controllers: [IncludedController] })
export class IncludedModule {}

@Module({ providers: [OrphanService], controllers: [OrphanController] })
export class OrphanModule {}

test('只挂载并预热根模块沿 imports 可达的模块内容', async () => {
  const app = new Hono()
  createRoot(app, '/api').mount(IncludedModule)

  // 未被根模块 imports 引用的 OrphanModule 的 provider 不会预热
  expect(constructed).toEqual(['reachable'])

  const included = await app.request('/api/included')
  expect(included.status).toBe(200)

  // 未被根模块 imports 引用的控制器不会挂载
  const orphan = await app.request('/api/orphan')
  expect(orphan.status).toBe(404)
})
