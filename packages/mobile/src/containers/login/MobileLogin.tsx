import { Button, NavBar } from 'antd-mobile'

import { LoginForm } from './widgets'

import './style.less'

const prefixCls = 'vkm-login'

export interface MobileLoginPageProps {
  onBack?: () => void
  onSuccess?: () => void
  onRegister?: () => void
}

/** 移动端登录聚合容器 */
export function MobileLoginPage(props: MobileLoginPageProps) {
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
