import type { Greeting } from '@platform/types'
import { Inject, Injectable } from 'server/decorators'
import type { Clock } from 'server/lib/clock'
import { ClockSymbol } from 'server/lib/clock'

/** 健康检查业务逻辑：只依赖 Clock，不感知 Hono 与数据库 */
@Injectable()
export class HealthService {
  @Inject(ClockSymbol)
  private readonly clock!: Clock

  getGreeting(): Greeting {
    return {
      message: 'Hello from Hono',
      time: this.clock.now().toISOString(),
    }
  }
}
