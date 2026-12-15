import { useRequest } from '@platform/hooks'
import { API_BASE, requestJSON } from '@platform/shared'
import type { AdminSummary } from '@platform/types'

export function useAdminSummary() {
  return useRequest<AdminSummary>(() => requestJSON<AdminSummary>(`${API_BASE}/admin/stats`))
}
