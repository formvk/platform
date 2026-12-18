import { useObserver } from '@formvk/reactive-react'

import { useAuth } from './use-auth'

/** 登录态只读快照：页面级守卫读取 ready / signedIn，无需直接依赖 reactive-react */
export function useAuthState() {
  const auth = useAuth()

  return useObserver(() => ({
    ready: auth.ready,
    loading: auth.loading,
    signedIn: auth.signedIn,
    user: auth.user,
  }))
}
