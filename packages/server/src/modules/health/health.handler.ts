import type { Handler } from 'hono'

import { ok } from '../../shared/http'
import type { HealthService } from './health.service'

export interface HealthHandlers {
  hello: Handler
}

export function createHealthHandlers(service: HealthService): HealthHandlers {
  return {
    hello: context => context.json(ok(service.getGreeting())),
  }
}
