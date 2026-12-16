import type { AdminSummaryModel } from '../models/admin-summary'
import { useAdminRoot } from './use-admin-root'

/** 概览是全局单例模型，直接挂在根模型下 */
export function useAdminSummary(): AdminSummaryModel {
  return useAdminRoot().summary
}
