import { loginAccount, saveAuthToken } from '@platform/core'
import { Button, Card, Form, Input, NavBar, Toast } from 'antd-mobile'
import { useState } from 'react'

import './style.less'

const prefixCls = 'vkm-login'

interface LoginFormValues {
  email: string
  password: string
}

export interface MobileLoginPageProps {
  onBack?: () => void
  onSuccess?: () => void
  onRegister?: () => void
}

export function MobileLoginPage(props: MobileLoginPageProps) {
  const [submitting, setSubmitting] = useState(false)

  const handleFinish = async (values: LoginFormValues) => {
    setSubmitting(true)

    try {
      const session = await loginAccount(values)
      saveAuthToken(session.token)
      props.onSuccess?.()
    } catch (reason) {
      Toast.show({
        icon: 'fail',
        content: reason instanceof Error ? reason.message : '登录失败，请稍后重试',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={prefixCls}>
      <NavBar onBack={props.onBack}>登录</NavBar>

      <div className={`${prefixCls}__body`}>
        <Card>
          <Form
            footer={
              <Button block type="submit" color="primary" loading={submitting}>
                登录
              </Button>
            }
            onFinish={values => void handleFinish(values as LoginFormValues)}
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
            <Form.Item name="password" label="密码" rules={[{ required: true, message: '请输入密码' }]}>
              <Input autoComplete="current-password" placeholder="请输入密码" type="password" />
            </Form.Item>
          </Form>
        </Card>

        <Button className={`${prefixCls}__link`} fill="none" onClick={props.onRegister}>
          还没有账号？去注册
        </Button>
      </div>
    </div>
  )
}
