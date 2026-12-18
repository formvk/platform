import { SchemaForm, Submit } from '@formvk/antd'
import { createForm, createSchema } from '@formvk/react'
import { useAuth } from '@platform/core'
import { Alert } from 'antd'
import { f } from 'pc/forms'
import { useState } from 'react'

import './style.less'

const prefixCls = 'vk-register-form'

interface RegisterFormValues {
  username: string
  avatar?: string
  email: string
  password: string
  confirmPassword: string
}

const schema = createSchema<RegisterFormValues>({
  username: f.Input({
    title: '用户名',
    required: true,
    componentProps: { autoComplete: 'username', placeholder: '请输入用户名', maxLength: 30 },
  }),
  avatar: f.AvatarField({
    title: '头像',
  }),
  email: f.Input({
    title: '邮箱',
    required: true,
    format: 'email',
    componentProps: { autoComplete: 'email', placeholder: 'you@example.com' },
  }),
  password: f.Password({
    title: '密码',
    required: true,
    minLength: 8,
    componentProps: { autoComplete: 'new-password', placeholder: '至少 8 位', checkStrength: false },
  }),
  confirmPassword: f.Password({
    title: '确认密码',
    required: true,
    validator(value, _rule, ctx) {
      if (value && value !== ctx.form.values.password) {
        return '两次输入的密码不一致'
      }
    },
    // 密码变化时重新校验确认密码，对应 antd 的 dependencies
    reactions: [
      field => {
        const password = field.query('.password').value()
        if (field.value || password) {
          field.validate().catch(() => {})
        }
      },
    ],
    componentProps: { autoComplete: 'new-password', placeholder: '请再次输入密码', checkStrength: false },
  }),
})

export interface RegisterFormProps {
  onSuccess?: () => void
}

/** 注册表单：schema 驱动字段与校验，提交走登录态模型，成功后交给容器跳转 */
export function RegisterForm(props: RegisterFormProps) {
  const auth = useAuth()
  const [form] = useState(() => createForm<RegisterFormValues>())
  const [error, setError] = useState<string>()

  const handleSubmit = async (values: RegisterFormValues) => {
    setError(undefined)

    try {
      await auth.register({
        username: values.username,
        email: values.email,
        password: values.password,
        avatar: values.avatar ?? '',
      })
      props.onSuccess?.()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '注册失败，请稍后重试')
    }
  }

  return (
    <SchemaForm form={form} schema={schema} layout="vertical" requiredMark={false} onAutoSubmit={handleSubmit}>
      {error ? <Alert className={`${prefixCls}__error`} type="error" showIcon message={error} /> : null}
      <Submit block>注册</Submit>
    </SchemaForm>
  )
}
