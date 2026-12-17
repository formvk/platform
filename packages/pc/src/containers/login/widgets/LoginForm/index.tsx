import { SchemaForm, Submit } from '@formvk/antd'
import { createForm, createSchema } from '@formvk/react'
import { useAuth } from '@platform/core'
import { Alert } from 'antd'
import { f } from 'pc/forms'
import { useState } from 'react'

import './style.less'

const prefixCls = 'vk-login-form'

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
    componentProps: { autoComplete: 'current-password', placeholder: '请输入密码', checkStrength: false },
  }),
})

export interface LoginFormProps {
  onSuccess?: () => void
}

/** 登录表单：schema 驱动字段与校验，提交走登录态模型，成功后交给容器跳转 */
export function LoginForm(props: LoginFormProps) {
  const auth = useAuth()
  const [form] = useState(() => createForm<LoginFormValues>())
  const [error, setError] = useState<string>()

  const handleSubmit = async (values: LoginFormValues) => {
    setError(undefined)

    try {
      await auth.login({ email: values.email, password: values.password })
      props.onSuccess?.()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '登录失败，请稍后重试')
    }
  }

  return (
    <SchemaForm form={form} schema={schema} layout="vertical" requiredMark={false} onAutoSubmit={handleSubmit}>
      {error ? <Alert className={`${prefixCls}__error`} type="error" showIcon message={error} /> : null}
      <Submit block>登录</Submit>
    </SchemaForm>
  )
}
