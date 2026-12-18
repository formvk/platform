import { useObserver } from '@formvk/reactive-react'

import { useAuth } from './use-auth'

/** 配置后台登录态只读快照：页面级守卫读取 ready / signedIn / isSuperAdmin */
export function useAuthState() {
  const auth = useAuth()

  return useObserver(() => ({
    ready: auth.ready,
    loading: auth.loading,
    signedIn: auth.signedIn,
    isSuperAdmin: auth.isSuperAdmin,
    user: auth.user,
  }))
}
