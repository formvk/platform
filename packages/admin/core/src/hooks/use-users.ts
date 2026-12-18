import type { UsersModel } from '../models/users'
import { useRoot } from './use-root'

export function useUsers(): UsersModel {
  return useRoot().users
}
