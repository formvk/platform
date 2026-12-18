import { request } from './request'
import type { SummaryResult } from './types'

/** 配置后台全局概览接口 */
export class SummaryService {
  /** GET /admin/global/stats */
  readonly get = request.createGet<SummaryResult>('/admin/global/stats')
}

export const summaryService = new SummaryService()
