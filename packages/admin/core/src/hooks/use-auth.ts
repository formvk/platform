import type { AuthModel } from '../models/auth'
import { useRoot } from './use-root'

export function useAuth(): AuthModel {
  return useRoot().auth
}
