import { Hono } from 'hono'
import { z } from 'zod'

import { Controller, Module, Query, createRoot } from '..'

/** 未标记为 @Controller，也没有任何模块引用它 */
export class NotAController {
  @Query(z.object({ keyword: z.string() }))
  search(query: { keyword: string }) {
    return query
  }
}

@Module({})
export class ScopeModule {}

@Controller('bad-scope')
export class BadScopeController {
  @Query(z.object({ keyword: z.string() }))
  search(query: { keyword: string }) {
    return query
  }
}

@Module({ controllers: [BadScopeController] })
export class BadScopeModule {}

test('未被当前模块图引用的非控制器类上的 @Query 不会影响其他模块挂载', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(ScopeModule)).not.toThrow()
})

test('@Query 用在可达控制器的非路由方法上时，挂载所属模块报错', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(BadScopeModule)).toThrow('@Query 只能用在 @Controller 的路由方法上')
})
