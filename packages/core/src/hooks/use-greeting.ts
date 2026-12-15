import { useRequest } from '@platform/hooks'
import { API_BASE, requestJSON } from '@platform/shared'
import type { Greeting } from '@platform/types'

export function useGreeting() {
  return useRequest<Greeting>(() => requestJSON<Greeting>(`${API_BASE}/hello`))
}
