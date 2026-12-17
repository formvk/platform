import { Hono } from 'hono'

import { Controller, Get, Inject, Injectable, Module, createRoot } from '..'

const CycleAToken = Symbol.for('CycleA')
const CycleBToken = Symbol.for('CycleB')

@Injectable(CycleAToken)
export class CycleA {
  @Inject(CycleBToken)
  private readonly b!: unknown

  value() {
    return this.b
  }
}

@Injectable(CycleBToken)
export class CycleB {
  @Inject(CycleAToken)
  private readonly a!: unknown

  value() {
    return this.a
  }
}

@Controller('cycle')
export class CycleController {
  @Inject(CycleAToken)
  private readonly a!: unknown

  @Get()
  ping() {
    return { hasA: Boolean(this.a) }
  }
}

@Module({ controllers: [CycleController] })
export class CycleModule {}

test('循环依赖在实例化时报出依赖链', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(CycleModule)).toThrow('检测到循环依赖：CycleA → CycleB → CycleA')
})
