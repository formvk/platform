import type { AdminSummary } from '@platform/types'

export interface StatsRepository {
  getSummary(): Promise<AdminSummary>
}
