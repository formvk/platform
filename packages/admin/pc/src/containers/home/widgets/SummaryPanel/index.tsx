import { useObserver } from '@formvk/reactive-react'
import { useAdminSummary } from '@platform/admin-core'
import { Button, Card, Space, Statistic, Typography } from 'antd'

import './style.less'

const { Text } = Typography

const prefixCls = 'va-home-summary'

export interface SummaryPanelProps {
  onEnter?: () => void
}

/** 概览卡片与操作：订阅概览模型，数据与加载态都取自模型 */
export function SummaryPanel(props: SummaryPanelProps) {
  const summary = useAdminSummary()

  return useObserver(() => {
    const stats = [
      { key: 'users', title: '用户数', value: summary.data?.users },
      { key: 'forms', title: '表单数', value: summary.data?.forms },
      { key: 'submissions', title: '提交量', value: summary.data?.submissions },
    ]

    return (
      <>
        {summary.error != null ? (
          <Text type="danger">{summary.error instanceof Error ? summary.error.message : '请求失败'}</Text>
        ) : null}

        <Space className={`${prefixCls}__stats`} size={16} wrap>
          {stats.map(item => (
            <Card key={item.key}>
              <Statistic title={item.title} loading={summary.loading} value={item.value ?? 0} />
            </Card>
          ))}
        </Space>

        <div className={`${prefixCls}__actions`}>
          <Space>
            <Button type="primary" loading={summary.loading} onClick={() => void summary.load()}>
              刷新数据
            </Button>
            <Button onClick={props.onEnter}>系统设置</Button>
          </Space>
        </div>
      </>
    )
  })
}
