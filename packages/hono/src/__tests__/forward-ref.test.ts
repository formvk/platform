import { Hono } from 'hono'

import { Controller, Get, Inject, Injectable, Module, createRoot, forwardRef } from '..'

const FnToken = Symbol('ForwardRefFn')

@Injectable()
export class PingService {
  @Inject(forwardRef(() => PongService))
  private readonly pong!: PongService

  @Inject(forwardRef(() => FnToken))
  private readonly createToken!: () => string

  ping() {
    return `ping-${this.pong.pong()}`
  }

  name() {
    return 'ping'
  }

  token() {
    return this.createToken()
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
    return { message: this.ping.ping(), token: this.ping.token() }
  }
}

@Module({
  providers: [PingService, PongService],
  controllers: [ForwardRefController],
  values: [{ token: FnToken, value: () => 'forward-ref-fn' }],
})
export class ForwardRefModule {}

test('forwardRef 可打破循环依赖，并在首次访问时解析真实实例', async () => {
  const app = new Hono()
  const root = createRoot(app, '/api')
  expect(() => root.mount(ForwardRefModule)).not.toThrow()

  const response = await app.request('/api/forward-ref')

  expect(response.status).toBe(200)
  await expect(response.json()).resolves.toEqual({
    code: 0,
    message: 'ok',
    data: { message: 'ping-pong-ping', token: 'forward-ref-fn' },
  })
})
