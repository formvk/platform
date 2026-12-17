import { Hono } from 'hono'
import { z } from 'zod'

import { Module, Query, createRoot } from '..'

export class NotAController {
  @Query(z.object({ keyword: z.string() }))
  search(query: { keyword: string }) {
    return query
  }
}

@Module({})
export class ScopeModule {}

test('@Query 只能用在 @Controller 的路由方法上，否则挂载时报错', () => {
  const root = createRoot(new Hono(), '/api')

  expect(() => root.mount(ScopeModule)).toThrow('只能用在 @Controller 的路由方法上')
})
