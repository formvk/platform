import { Button, NavBar } from 'antd-mobile'

import { LoginForm } from './widgets'

import './style.less'

const prefixCls = 'vkm-login'

export interface LoginProps {
  onBack?: () => void
  onSuccess?: () => void
  onRegister?: () => void
}

/** 登录聚合容器 */
export default function Login(props: LoginProps) {
  return (
    <div className={prefixCls}>
      <NavBar onBack={props.onBack}>登录</NavBar>

      <div className={`${prefixCls}__body`}>
        <LoginForm onSuccess={props.onSuccess} />

        <Button className={`${prefixCls}__link`} fill="none" onClick={props.onRegister}>
          还没有账号？去注册
        </Button>
      </div>
    </div>
  )
}
