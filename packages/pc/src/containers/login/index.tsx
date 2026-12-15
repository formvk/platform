import { loginAccount, saveAuthToken } from '@platform/core'
import { Alert, Button, Card, Form, Input, Space, Typography } from 'antd'
import { useState } from 'react'

import './style.less'

const { Paragraph, Title } = Typography

const prefixCls = 'vk-login'

interface LoginFormValues {
  email: string
  password: string
}

export interface LoginPageProps {
  onBack?: () => void
  onSuccess?: () => void
  onRegister?: () => void
}

export function LoginPage(props: LoginPageProps) {
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  const handleFinish = async (values: LoginFormValues) => {
    setSubmitting(true)
    setError(undefined)

    try {
      const session = await loginAccount(values)
      saveAuthToken(session.token)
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
          登录
        </Title>
        <Paragraph type="secondary">使用邮箱与密码登录 Formvk Platform。</Paragraph>

        <Form<LoginFormValues> layout="vertical" requiredMark={false} onFinish={handleFinish}>
          <Form.Item
            label="邮箱"
            name="email"
            rules={[
              { required: true, message: '请输入邮箱' },
              { type: 'email', message: '请输入有效的邮箱地址' },
            ]}
          >
            <Input autoComplete="email" placeholder="you@example.com" />
          </Form.Item>
          <Form.Item label="密码" name="password" rules={[{ required: true, message: '请输入密码' }]}>
            <Input.Password autoComplete="current-password" placeholder="请输入密码" />
          </Form.Item>

          {error ? <Alert className={`${prefixCls}__error`} type="error" showIcon message={error} /> : null}

          <Button type="primary" htmlType="submit" block loading={submitting}>
            登录
          </Button>
        </Form>

        <div className={`${prefixCls}__footer`}>
          <Space size={8}>
            <Button type="link" onClick={props.onRegister}>
              还没有账号？去注册
            </Button>
            <Button type="link" onClick={props.onBack}>
              返回首页
            </Button>
          </Space>
        </div>
      </Card>
    </main>
  )
}
