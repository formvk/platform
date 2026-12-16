import { useAuth } from '@platform/core'
import { Button, Card, Form, Input, Toast } from 'antd-mobile'
import { useState } from 'react'

import './style.less'

const prefixCls = 'vkm-register-form'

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
  const [submitting, setSubmitting] = useState(false)

  const handleFinish = async (values: RegisterFormValues) => {
    setSubmitting(true)

    try {
      await auth.register({ email: values.email, password: values.password })
      props.onSuccess?.()
    } catch (reason) {
      Toast.show({
        icon: 'fail',
        content: reason instanceof Error ? reason.message : '注册失败，请稍后重试',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card className={prefixCls}>
      <Form
        footer={
          <Button block type="submit" color="primary" loading={submitting}>
            注册
          </Button>
        }
        onFinish={values => void handleFinish(values as RegisterFormValues)}
      >
        <Form.Item
          name="email"
          label="邮箱"
          rules={[
            { required: true, message: '请输入邮箱' },
            { type: 'email', message: '请输入有效的邮箱地址' },
          ]}
        >
          <Input autoComplete="email" placeholder="you@example.com" />
        </Form.Item>
        <Form.Item
          name="password"
          label="密码"
          rules={[
            { required: true, message: '请输入密码' },
            { min: 8, message: '密码至少 8 位' },
          ]}
        >
          <Input autoComplete="new-password" placeholder="至少 8 位" type="password" />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label="确认密码"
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
          <Input autoComplete="new-password" placeholder="请再次输入密码" type="password" />
        </Form.Item>
      </Form>
    </Card>
  )
}
