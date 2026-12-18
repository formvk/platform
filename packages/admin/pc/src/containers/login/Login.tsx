import { useAuth } from '@platform/admin-core'
import { Alert, Button, Card, Input, Space, Typography } from 'antd'
import { useState } from 'react'

import './style.less'

const { Paragraph, Title } = Typography

const prefixCls = 'va-login'

export interface LoginProps {
  onSuccess?: () => void
}

/** 配置后台登录容器：仅超级管理员可进入全局管理，普通用户登录后展示无权限页 */
export default function Login(props: LoginProps) {
  const auth = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('请输入邮箱与密码')
      return
    }

    setSubmitting(true)
    setError(undefined)

    try {
      await auth.login({ email: email.trim(), password })
      props.onSuccess?.()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '登录失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className={prefixCls}>
      <Card className={`${prefixCls}__card`}>
        <Title className={`${prefixCls}__title`} level={3}>
          配置后台登录
        </Title>
        <Paragraph type="secondary">仅超级管理员可访问全局管理。</Paragraph>

        <Space className={`${prefixCls}__form`} direction="vertical" size={12}>
          {error ? <Alert message={error} showIcon type="error" /> : null}
          <Input
            autoComplete="email"
            placeholder="邮箱"
            value={email}
            onChange={event => setEmail(event.target.value)}
          />
          <Input.Password
            autoComplete="current-password"
            placeholder="密码"
            value={password}
            onChange={event => setPassword(event.target.value)}
            onPressEnter={handleLogin}
          />
          <Button block loading={submitting} type="primary" onClick={handleLogin}>
            登录
          </Button>
        </Space>
      </Card>
    </main>
  )
}
