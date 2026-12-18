import { useObserver } from '@formvk/reactive-react'
import { useEffect } from 'react'

import type { WorkspaceModel } from '../models/workspace'
import { useRoot } from './use-root'

/** 工作空间模型：登录后自动加载一次工作空间列表 */
export function useWorkspace(): WorkspaceModel {
  const root = useRoot()
  const signedIn = useObserver(() => root.auth.signedIn)

  useEffect(() => {
    if (signedIn) {
      void root.workspace.load(true)
    } else {
      root.workspace.reset()
    }
  }, [signedIn, root])

  return root.workspace
}
