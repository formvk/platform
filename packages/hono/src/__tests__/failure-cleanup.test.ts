import { Hono } from 'hono'

import type { OnModuleDestroy, OnModuleInit } from '..'
import { Container, Controller, Get, Injectable, Module, createRoot } from '..'

const initEvents: string[] = []

@Injectable()
export class InitFailService implements OnModuleInit, OnModuleDestroy {
  onModuleInit() {
    initEvents.push('init')
    throw new Error('init failed')
  }

  onModuleDestroy() {
    initEvents.push('destroy')
  }
}

@Controller('cleanup')
export class CleanupController {
  @Get()
  index() {
    return { ok: true }
  }
}

@Module({ providers: [InitFailService], controllers: [CleanupController] })
export class CleanupModule {}

test('onModuleInit 抛错导致 mount 失败时销毁已创建实例且不留下路由', () => {
  initEvents.length = 0
  const app = new Hono()
  const root = createRoot(app, '/api')

  expect(() => root.mount(CleanupModule)).toThrow('init failed')
  expect(initEvents).toEqual(['init', 'destroy'])
  expect(app.routes.some(route => route.path === '/api/cleanup')).toBe(false)
})

const ctorEvents: string[] = []

@Injectable()
export class CreatedBeforeFailure implements OnModuleDestroy {
  onModuleDestroy() {
    ctorEvents.push('destroyed')
  }
}

@Injectable()
export class FailingConstructor {
  constructor() {
    throw new Error('constructor failed')
  }
}

@Controller('ctor-fail')
export class CtorFailController {
  @Get()
  index() {
    return { ok: true }
  }
}

@Module({ providers: [CreatedBeforeFailure, FailingConstructor], controllers: [CtorFailController] })
export class CtorFailModule {}

test('provider 构造抛错导致 mount 失败时同样清理前面已创建的实例', () => {
  ctorEvents.length = 0
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(CtorFailModule)).toThrow('constructor failed')
  expect(ctorEvents).toEqual(['destroyed'])
})

const destroyEvents: string[] = []

@Injectable()
export class FirstDestroyable implements OnModuleDestroy {
  onModuleDestroy() {
    destroyEvents.push('first')
  }
}

@Injectable()
export class ThrowingDestroyable implements OnModuleDestroy {
  onModuleDestroy() {
    destroyEvents.push('throwing')
    throw new Error('destroy failed')
  }
}

@Injectable()
export class SecondDestroyable implements OnModuleDestroy {
  onModuleDestroy() {
    destroyEvents.push('second')
  }
}

test('destroy 中某个钩子抛错时仍继续销毁其余实例并清空缓存', () => {
  destroyEvents.length = 0
  const container = new Container()
  const first = container.resolveClass(FirstDestroyable)
  container.resolveClass(ThrowingDestroyable)
  container.resolveClass(SecondDestroyable)

  expect(() => container.destroy()).toThrow('destroy failed')
  expect(destroyEvents).toEqual(['second', 'throwing', 'first'])

  // 缓存已经清空：再次解析会创建新实例
  const fresh = container.resolveClass(FirstDestroyable)
  expect(fresh).not.toBe(first)
})
