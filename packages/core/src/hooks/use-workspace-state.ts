import { useObserver } from '@formvk/reactive-react'

import { useWorkspace } from './use-workspace'

/** 工作空间只读快照：页面级逻辑读取加载与当前空间状态 */
export function useWorkspaceState() {
  const workspace = useWorkspace()

  return useObserver(() => ({
    currentId: workspace.currentId,
    current: workspace.current,
    loading: workspace.loading,
    loaded: workspace.loaded,
    error: workspace.error,
  }))
}
