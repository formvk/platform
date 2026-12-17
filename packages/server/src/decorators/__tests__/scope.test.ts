import { Hono } from 'hono'
import type { AppEnv } from 'server/shared/context'
import { z } from 'zod'

import { Query, mountControllers } from '..'

export class NotAController {
  @Query(z.object({ keyword: z.string() }))
  search(query: { keyword: string }) {
    return query
  }
}

test('@Query 只能用在 @Controller 的路由方法上，否则挂载时报错', () => {
  expect(() => mountControllers(new Hono<AppEnv>(), '/api')).toThrow('只能用在 @Controller 的路由方法上')
})
