import type { SummaryModel } from '../models/summary'
import { useRoot } from './use-root'

export function useSummary(): SummaryModel {
  return useRoot().summary
}
