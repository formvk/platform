import { createContextHook } from '@formvk/react'
import { useEffect, useMemo } from 'react'

import { AdminRootModel } from '../models/root'

/** 应用入口创建唯一一份根模型，并触发全局模型的首次加载 */
export function useAdminRootCreator(): AdminRootModel {
  const root = useMemo(() => new AdminRootModel(), [])

  useEffect(() => {
    void root.summary.load()
  }, [root])

  return root
}

/** 根模型上下文：AdminRootProvider 注入，useAdminRoot 在 hook 或容器内读取 */
export const [AdminRootProvider, useAdminRoot] = createContextHook<AdminRootModel>('AdminRoot')
