import type { Handler } from 'hono'

import type { AdminService } from './admin.service'

export interface AdminHandlers {
  stats: Handler
}

export function createAdminHandlers(service: AdminService): AdminHandlers {
  return {
    stats: async context => context.json(await service.getSummary()),
  }
}
