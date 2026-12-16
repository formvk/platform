import { Button, NavBar } from 'antd-mobile'

import { RegisterForm } from './widgets'

import './style.less'

const prefixCls = 'vkm-register'

export interface MobileRegisterPageProps {
  onBack?: () => void
  onSuccess?: () => void
  onLogin?: () => void
}

/** 移动端注册聚合容器 */
export function MobileRegisterPage(props: MobileRegisterPageProps) {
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
