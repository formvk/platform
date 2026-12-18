import { SchemaForm, Submit } from '@formvk/antd-mobile'
import { createForm, createSchema } from '@formvk/react'
import { useAuth } from '@platform/core'
import { Card, Toast } from 'antd-mobile'
import { f } from 'mobile/forms'
import { useState } from 'react'

import './style.less'

const prefixCls = 'vkm-login-form'

interface LoginFormValues {
  email: string
  password: string
}

const schema = createSchema<LoginFormValues>({
  email: f.Input({
    title: '邮箱',
    required: true,
    format: 'email',
    componentProps: { autoComplete: 'email', placeholder: 'you@example.com' },
  }),
  password: f.Password({
    title: '密码',
    required: true,
    componentProps: { autoComplete: 'current-password', placeholder: '请输入密码' },
  }),
})

export interface LoginFormProps {
  onSuccess?: () => void
}

/** 登录表单：schema 驱动字段与校验，提交走登录态模型，成功后交给容器跳转 */
export function LoginForm(props: LoginFormProps) {
  const auth = useAuth()
  const [form] = useState(() => createForm<LoginFormValues>())

  const handleSubmit = async (values: LoginFormValues) => {
    try {
      await auth.login({ email: values.email, password: values.password })
      props.onSuccess?.()
    } catch (reason) {
      Toast.show({
        icon: 'fail',
        content: reason instanceof Error ? reason.message : '登录失败，请稍后重试',
      })
    }
  }

  return (
    <Card className={prefixCls}>
      <SchemaForm form={form} schema={schema} onAutoSubmit={handleSubmit}>
        <Submit>登录</Submit>
      </SchemaForm>
    </Card>
  )
}
