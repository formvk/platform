import { useAuth } from '@platform/admin-core'
import { Button, Card, Input, NavBar, Toast } from 'antd-mobile'
import { useState } from 'react'

import './style.less'

const prefixCls = 'vam-login'

export interface LoginProps {
  onSuccess?: () => void
}

/** 配置后台移动端登录容器 */
export default function Login(props: LoginProps) {
  const auth = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('请输入邮箱与密码')
      return
    }

    setSubmitting(true)
    setError(undefined)

    try {
      await auth.login({ email: email.trim(), password })
      props.onSuccess?.()
    } catch (reason) {
      const content = reason instanceof Error ? reason.message : '登录失败，请稍后重试'
      setError(content)
      Toast.show({ icon: 'fail', content })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={prefixCls}>
      <NavBar backIcon={false}>配置后台登录</NavBar>

      <div className={`${prefixCls}__body`}>
        <Card title="仅超级管理员可访问全局管理">
          <div className={`${prefixCls}__form`}>
            <Input autoComplete="email" placeholder="邮箱" value={email} onChange={setEmail} />
            <Input
              autoComplete="current-password"
              placeholder="密码"
              type="password"
              value={password}
              onChange={setPassword}
              onEnterPress={handleLogin}
            />
            {error ? <div className={`${prefixCls}__error`}>{error}</div> : null}
            <Button block color="primary" loading={submitting} onClick={handleLogin}>
              登录
            </Button>
          </div>
        </Card>
      </div>
    </div>
  )
}
