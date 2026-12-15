import { IconArrowRight, IconCheck } from '@platform/components'
import { useAuth, useGreeting } from '@platform/core'
import { Button, Card, Space, Tag, Typography } from 'antd'
import { useState } from 'react'

import './style.less'

const { Paragraph, Text, Title } = Typography

const prefixCls = 'vk-home'

export interface HomePageProps {
  onEnter?: () => void
  onLogin?: () => void
  onRegister?: () => void
}

export function HomePage(props: HomePageProps) {
  const { data, loading, error, reload } = useGreeting()
  const { user, loading: authLoading, logout } = useAuth()
  const [loggingOut, setLoggingOut] = useState(false)

  const handleLogout = async () => {
    setLoggingOut(true)

    try {
      await logout()
    } finally {
      setLoggingOut(false)
    }
  }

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

      <div className={`${prefixCls}__cards`}>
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

        <Card className={`${prefixCls}__card`} title="账号">
          {authLoading ? <Text type="secondary">正在读取登录状态…</Text> : null}

          {!authLoading && user ? (
            <Space direction="vertical" size={8}>
              <Text>
                已登录：<Text strong>{user.email}</Text>
              </Text>
              <Button loading={loggingOut} onClick={handleLogout}>
                退出登录
              </Button>
            </Space>
          ) : null}

          {!authLoading && !user ? (
            <Space direction="vertical" size={8}>
              <Text type="secondary">未登录，注册或登录后可保存表单数据。</Text>
              <Space>
                <Button type="primary" onClick={props.onLogin}>
                  登录
                </Button>
                <Button onClick={props.onRegister}>注册</Button>
              </Space>
            </Space>
          ) : null}
        </Card>
      </div>
    </main>
  )
}
