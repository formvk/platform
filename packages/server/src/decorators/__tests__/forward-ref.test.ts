import { Hono } from 'hono'
import type { AppEnv } from 'server/shared/context'

import { Controller, Get, Inject, Injectable, forwardRef, mountControllers } from '..'

@Injectable()
export class PingService {
  @Inject(forwardRef(() => PongService))
  private readonly pong!: PongService

  ping() {
    return `ping-${this.pong.pong()}`
  }

  name() {
    return 'ping'
  }
}

@Injectable()
export class PongService {
  @Inject(PingService)
  private readonly ping!: PingService

  pong() {
    return `pong-${this.ping.name()}`
  }
}

@Controller('forward-ref')
export class ForwardRefController {
  @Inject(PingService)
  private readonly ping!: PingService

  @Get()
  index() {
    return { message: this.ping.ping() }
  }
}

test('forwardRef 可打破循环依赖，并在首次访问时解析真实实例', async () => {
  const app = new Hono<AppEnv>()
  expect(() => mountControllers(app, '/api')).not.toThrow()

  const response = await app.request('/api/forward-ref')

  expect(response.status).toBe(200)
  await expect(response.json()).resolves.toEqual({
    code: 0,
    message: 'ok',
    data: { message: 'ping-pong-ping' },
  })
})
