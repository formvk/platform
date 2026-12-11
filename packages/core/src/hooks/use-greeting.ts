import { useRequest } from '@platform/hooks'
import { requestJSON } from '@platform/shared'
import type { Greeting } from '@platform/types'

export function useGreeting() {
  return useRequest<Greeting>(() => requestJSON<Greeting>('/api/hello'))
}
