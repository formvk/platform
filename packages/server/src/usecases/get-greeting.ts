import type { Greeting } from '@platform/types'

import type { Clock } from '../ports/clock'

export function createGetGreeting(clock: Clock) {
  return (): Greeting => ({
    message: 'Hello from Hono',
    time: clock.now().toISOString(),
  })
}
