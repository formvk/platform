import { Injectable } from '@nestjs/common'
import type { AdminSummary } from '@platform/types'

@Injectable()
export class AdminService {
  getSummary(): AdminSummary {
    return {
      users: 128,
      forms: 36,
      submissions: 12048,
    }
  }
}
