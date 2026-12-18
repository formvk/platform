import { useSummary } from '@platform/admin-core'
import { Typography } from 'antd'
import { useEffect } from 'react'

import { SummaryPanel } from './widgets'

import './style.less'

const { Title } = Typography

const prefixCls = 'va-global'

/** 全局概览内容容器：只负责数据加载与统计展示，布局由 GlobalLayout 提供 */
export default function Global() {
  const summary = useSummary()

  useEffect(() => {
    void summary.load()
  }, [summary])

  return (
    <div className={prefixCls}>
      <Title level={3}>全局概览</Title>
      <SummaryPanel />
    </div>
  )
}
