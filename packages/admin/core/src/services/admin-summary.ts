import { request } from './request'
import type { AdminSummaryResult } from './types'

/** 配置后台概览接口：模型只依赖这一层 */
export class AdminSummaryService {
  get(): Promise<AdminSummaryResult> {
    return request.get<AdminSummaryResult>('/admin/stats').then(response => response.data)
  }
}

export const adminSummaryService = new AdminSummaryService()
