import { useAuth } from '@platform/core'
import { Alert, Button, Form, Input } from 'antd'
import { useState } from 'react'

import './style.less'

const prefixCls = 'vk-register-form'

interface RegisterFormValues {
  email: string
  password: string
  confirmPassword: string
}

export interface RegisterFormProps {
  onSuccess?: () => void
}

/** 注册表单：提交走登录态模型，成功后交给容器跳转 */
export function RegisterForm(props: RegisterFormProps) {
  const auth = useAuth()
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  const handleFinish = async (values: RegisterFormValues) => {
    setSubmitting(true)
    setError(undefined)

    try {
      await auth.register({ email: values.email, password: values.password })
      props.onSuccess?.()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '注册失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  return (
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
  )
}
