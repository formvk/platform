import type { Greeting } from '@platform/types'

import type { Clock } from '../../lib/clock'

export interface HealthService {
  getGreeting(): Greeting
}

export function createHealthService(clock: Clock): HealthService {
  return {
    getGreeting: () => ({
      message: 'Hello from Hono',
      time: clock.now().toISOString(),
    }),
  }
}
