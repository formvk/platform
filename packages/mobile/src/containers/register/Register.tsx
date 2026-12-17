import { Button, NavBar } from 'antd-mobile'

import { RegisterForm } from './widgets'

import './style.less'

const prefixCls = 'vkm-register'

export interface RegisterProps {
  onBack?: () => void
  onSuccess?: () => void
  onLogin?: () => void
}

/** 注册聚合容器 */
export default function Register(props: RegisterProps) {
  return (
    <div className={prefixCls}>
      <NavBar onBack={props.onBack}>注册</NavBar>

      <div className={`${prefixCls}__body`}>
        <RegisterForm onSuccess={props.onSuccess} />

        <Button className={`${prefixCls}__link`} fill="none" onClick={props.onLogin}>
          已有账号？去登录
        </Button>
      </div>
    </div>
  )
}
