import { registerAccount, saveAuthToken } from '@platform/core'
import { Alert, Button, Card, Form, Input, Space, Typography } from 'antd'
import { useState } from 'react'

import './style.less'

const { Paragraph, Title } = Typography

const prefixCls = 'vk-register'

interface RegisterFormValues {
  email: string
  password: string
  confirmPassword: string
}

export interface RegisterPageProps {
  onBack?: () => void
  onSuccess?: () => void
  onLogin?: () => void
}

export function RegisterPage(props: RegisterPageProps) {
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  const handleFinish = async (values: RegisterFormValues) => {
    setSubmitting(true)
    setError(undefined)

    try {
      const session = await registerAccount({ email: values.email, password: values.password })
      saveAuthToken(session.token)
      props.onSuccess?.()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '注册失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className={prefixCls}>
      <Card className={`${prefixCls}__card`}>
        <Title className={`${prefixCls}__title`} level={3}>
          注册
        </Title>
        <Paragraph type="secondary">使用邮箱注册 Formvk Platform 账号，注册成功后将自动登录。</Paragraph>

        <Form<RegisterFormValues> layout="vertical" requiredMark={false} onFinish={handleFinish}>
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
          <Form.Item
            label="密码"
            name="password"
            rules={[
              { required: true, message: '请输入密码' },
              { min: 8, message: '密码至少 8 位' },
            ]}
          >
            <Input.Password autoComplete="new-password" placeholder="至少 8 位" />
          </Form.Item>
          <Form.Item
            label="确认密码"
            name="confirmPassword"
            dependencies={['password']}
            rules={[
              { required: true, message: '请再次输入密码' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('password') === value) {
                    return Promise.resolve()
                  }
                  return Promise.reject(new Error('两次输入的密码不一致'))
                },
              }),
            ]}
          >
            <Input.Password autoComplete="new-password" placeholder="请再次输入密码" />
          </Form.Item>

          {error ? <Alert className={`${prefixCls}__error`} type="error" showIcon message={error} /> : null}

          <Button type="primary" htmlType="submit" block loading={submitting}>
            注册
          </Button>
        </Form>

        <div className={`${prefixCls}__footer`}>
          <Space size={8}>
            <Button type="link" onClick={props.onLogin}>
              已有账号？去登录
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
