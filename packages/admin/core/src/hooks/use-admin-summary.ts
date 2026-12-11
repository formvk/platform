import { useRequest } from '@platform/hooks'
import { requestJSON } from '@platform/shared'
import type { AdminSummary } from '@platform/types'

export function useAdminSummary() {
  return useRequest<AdminSummary>(() => requestJSON<AdminSummary>('/api/admin/stats'))
}
