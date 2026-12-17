import type { SummaryModel } from '../models/summary'
import { useRoot } from './use-root'

/** 概览是全局单例模型，直接挂在根模型下 */
export function useSummary(): SummaryModel {
  return useRoot().summary
}
