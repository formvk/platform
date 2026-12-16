import type { AuthModel } from '../models/auth'
import { useRoot } from './use-root'

/** 登录态是全局单例模型，直接挂在根模型下 */
export function useAuth(): AuthModel {
  return useRoot().auth
}
