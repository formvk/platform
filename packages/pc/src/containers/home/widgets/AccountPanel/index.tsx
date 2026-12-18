import { useObserver } from '@formvk/reactive-react'
import { useAuth } from '@platform/core'
import { Avatar, Button, Card, Space, Typography } from 'antd'
import { useState } from 'react'

import './style.less'

const { Text } = Typography

const prefixCls = 'vk-home-account'

export interface AccountPanelProps {
  onLogin?: () => void
  onRegister?: () => void
  onProfile?: () => void
}

/** 账号卡片：订阅登录态模型并给出登录 / 退出入口 */
export function AccountPanel(props: AccountPanelProps) {
  const auth = useAuth()
  const [loggingOut, setLoggingOut] = useState(false)

  const handleLogout = async () => {
    setLoggingOut(true)

    try {
      await auth.logout()
    } finally {
      setLoggingOut(false)
    }
  }

  return useObserver(() => (
    <Card className={prefixCls} title="账号">
      {auth.loading ? <Text type="secondary">正在读取登录状态…</Text> : null}

      {!auth.loading && auth.user ? (
        <Space direction="vertical" size={8}>
          <Space>
            <Avatar src={auth.user.avatar || undefined}>{auth.user.username.slice(0, 1).toUpperCase()}</Avatar>
            <div>
              <Text strong>{auth.user.username}</Text>
              <br />
              <Text type="secondary">{auth.user.email}</Text>
            </div>
          </Space>
          <Space>
            <Button type="primary" onClick={props.onProfile}>
              个人中心
            </Button>
            <Button loading={loggingOut} onClick={handleLogout}>
              退出登录
            </Button>
          </Space>
        </Space>
      ) : null}

      {!auth.loading && !auth.user ? (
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
  ))
}
