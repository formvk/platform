import type { Greeting } from '@platform/types'
import type { Clock } from 'server/lib/clock'

/** 健康检查业务逻辑：只依赖注入的 Clock，不感知 Hono 与数据库 */
export class HealthService {
  private readonly clock: Clock

  constructor(clock: Clock) {
    this.clock = clock
  }

  getGreeting(): Greeting {
    return {
      message: 'Hello from Hono',
      time: this.clock.now().toISOString(),
    }
  }
}
