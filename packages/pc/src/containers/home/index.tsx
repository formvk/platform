import { IconArrowRight, IconCheck } from '@platform/components'
import { useGreeting } from '@platform/core'
import { Button, Card, Space, Tag, Typography } from 'antd'

import './style.less'

const { Paragraph, Text, Title } = Typography

const prefixCls = 'vk-home'

export interface HomePageProps {
  onEnter?: () => void
}

export function HomePage(props: HomePageProps) {
  const { data, loading, error, reload } = useGreeting()

  return (
    <main className={prefixCls}>
      <header className={`${prefixCls}__header`}>
        <Tag color="blue">PC</Tag>
        <Title className={`${prefixCls}__title`} level={2}>
          Formvk Platform
        </Title>
        <Paragraph type="secondary">
          页面位于 @platform/pc，模型与 hooks 位于 @platform/core，公用能力来自 @platform/components 与
          @platform/hooks。
        </Paragraph>
      </header>

      <Card className={`${prefixCls}__card`} title="服务端联通性">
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
    </main>
  )
}
