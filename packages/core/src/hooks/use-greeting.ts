import { useRequest } from '@platform/hooks'
import { getAPIBase, requestJSON } from '@platform/shared'
import type { Greeting } from '@platform/types'

export function useGreeting() {
  return useRequest<Greeting>(() => requestJSON<Greeting>(`${getAPIBase()}/hello`))
}
