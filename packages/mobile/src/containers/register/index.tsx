import { registerAccount, saveAuthToken } from '@platform/core'
import { Button, Card, Form, Input, NavBar, Toast } from 'antd-mobile'
import { useState } from 'react'

import './style.less'

const prefixCls = 'vkm-register'

interface RegisterFormValues {
  email: string
  password: string
  confirmPassword: string
}

export interface MobileRegisterPageProps {
  onBack?: () => void
  onSuccess?: () => void
  onLogin?: () => void
}

export function MobileRegisterPage(props: MobileRegisterPageProps) {
  const [submitting, setSubmitting] = useState(false)

  const handleFinish = async (values: RegisterFormValues) => {
    setSubmitting(true)

    try {
      const session = await registerAccount({ email: values.email, password: values.password })
      saveAuthToken(session.token)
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
    <div className={prefixCls}>
      <NavBar onBack={props.onBack}>注册</NavBar>

      <div className={`${prefixCls}__body`}>
        <Card>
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

        <Button className={`${prefixCls}__link`} fill="none" onClick={props.onLogin}>
          已有账号？去登录
        </Button>
      </div>
    </div>
  )
}
