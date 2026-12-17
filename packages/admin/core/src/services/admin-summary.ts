import { request } from './request'
import type { AdminSummaryResult } from './types'

/** 配置后台概览接口：模型只依赖这一层 */
export class AdminSummaryService {
  /** GET /admin/stats */
  readonly get = request.createGet<AdminSummaryResult>('/admin/stats')
}

export const adminSummaryService = new AdminSummaryService()
