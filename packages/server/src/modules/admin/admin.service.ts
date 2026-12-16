import type { AdminSummary } from '@platform/types'

import type { AdminRepository } from './admin.repository'

export interface AdminService {
  getSummary(): Promise<AdminSummary>
}

export function createAdminService(repository: AdminRepository): AdminService {
  return {
    getSummary: () => repository.getSummary(),
  }
}
