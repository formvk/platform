import { IconArrowRight, IconCheck } from '@platform/components'
import { useGreeting } from '@platform/core'
import { Button, Card, Space, Typography } from 'antd'

import './style.less'

const { Text } = Typography

const prefixCls = 'vk-home-service'

export interface ServiceStatusProps {
  onEnter?: () => void
}

/** 服务端联通性卡片：只关心 /api/hello 的请求状态 */
export function ServiceStatus(props: ServiceStatusProps) {
  const { data, loading, error, reload } = useGreeting()

  return (
    <Card className={prefixCls} title="服务端联通性">
      {loading ? <Text type="secondary">正在请求 /api/hello ...</Text> : null}
      {!loading && error != null ? (
        <Text type="danger">{error instanceof Error ? error.message : '请求失败'}</Text>
      ) : null}
      {!loading && error == null && data ? (
        <Space direction="vertical" size={4}>
          <Space>
            <IconCheck className={`${prefixCls}__icon`} />
            <Text strong>{data.message}</Text>
          </Space>
          <Text type="secondary">服务端时间：{data.time}</Text>
        </Space>
      ) : null}

      <div className={`${prefixCls}__actions`}>
        <Space>
          <Button type="primary" loading={loading} onClick={reload}>
            重新请求
          </Button>
          <Button icon={<IconArrowRight />} onClick={props.onEnter}>
            进入应用
          </Button>
        </Space>
      </div>
    </Card>
  )
}
