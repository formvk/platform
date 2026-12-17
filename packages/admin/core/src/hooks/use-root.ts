import { createContextHook } from '@formvk/react'
import { useEffect, useMemo } from 'react'

import { RootModel } from '../models/root'

/** 应用入口创建唯一一份根模型，并触发全局模型的首次加载 */
export function useRootCreator(): RootModel {
  const root = useMemo(() => new RootModel(), [])

  useEffect(() => {
    void root.summary.load()
  }, [root])

  return root
}

/** 根模型上下文：RootProvider 注入，useRoot 在 hook 或容器内读取 */
export const [RootProvider, useRoot] = createContextHook<RootModel>('Root')
