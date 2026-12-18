import { useObserver } from '@formvk/reactive-react'
import { useSummary } from '@platform/admin-core'
import { Alert, Card, Col, Row, Spin, Statistic } from 'antd'

import './style.less'

const prefixCls = 'va-global-summary'

/** 全局概览统计卡片：用户数、个人空间数、团队空间数 */
export function SummaryPanel() {
  const summary = useSummary()

  return useObserver(() => {
    if (summary.error) {
      return <Alert message="全局概览加载失败" showIcon type="error" />
    }

    if (summary.loading && !summary.data) {
      return <Spin />
    }

    const data = summary.data

    return (
      <Row className={prefixCls} gutter={16}>
        <Col span={8}>
          <Card>
            <Statistic title="用户数" value={data?.users ?? 0} />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic title="个人工作空间" value={data?.personalWorkspaces ?? 0} />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic title="团队工作空间" value={data?.teamWorkspaces ?? 0} />
          </Card>
        </Col>
      </Row>
    )
  })
}
