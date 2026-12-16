import { useAuth } from '@platform/core'
import { Alert, Button, Form, Input } from 'antd'
import { useState } from 'react'

import './style.less'

const prefixCls = 'vk-login-form'

interface LoginFormValues {
  email: string
  password: string
}

export interface LoginFormProps {
  onSuccess?: () => void
}

/** 登录表单：提交走登录态模型，成功后交给容器跳转 */
export function LoginForm(props: LoginFormProps) {
  const auth = useAuth()
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  const handleFinish = async (values: LoginFormValues) => {
    setSubmitting(true)
    setError(undefined)

    try {
      await auth.login(values)
      props.onSuccess?.()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '登录失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  return (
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
  )
}
