import type { Handler } from 'hono'
import { ok } from 'server/shared/http'

import type { AdminService } from './admin.service'

export interface AdminHandlers {
  stats: Handler
}

export function createAdminHandlers(service: AdminService): AdminHandlers {
  return {
    stats: async context => context.json(ok(await service.getSummary())),
  }
}
