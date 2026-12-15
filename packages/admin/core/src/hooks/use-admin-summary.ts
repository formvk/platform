import { useRequest } from '@platform/hooks'
import { getAPIBase, requestJSON } from '@platform/shared'
import type { AdminSummary } from '@platform/types'

export function useAdminSummary() {
  return useRequest<AdminSummary>(() => requestJSON<AdminSummary>(`${getAPIBase()}/admin/stats`))
}
