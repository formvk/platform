import type { AdminSummary } from '@platform/types'

import type { StatsRepository } from '../ports/stats-repository'

export function createGetAdminSummary(stats: StatsRepository) {
  return (): Promise<AdminSummary> => stats.getSummary()
}
