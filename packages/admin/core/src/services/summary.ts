import { request } from './request'
import type { SummaryResult } from './types'

/** 配置后台概览接口：模型只依赖这一层 */
export class SummaryService {
  /** GET /admin/stats */
  readonly get = request.createGet<SummaryResult>('/admin/stats')
}

export const summaryService = new SummaryService()
