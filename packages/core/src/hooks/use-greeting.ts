import { useRequest } from '@platform/hooks'
import type { Greeting } from '@platform/types'

import { greetingService } from '../services'

export function useGreeting() {
  return useRequest<Greeting>(() => greetingService.get())
}
