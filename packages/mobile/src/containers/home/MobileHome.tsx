import { IconArrowRight } from '@platform/components'
import { NavBar } from 'antd-mobile'

import { AccountCard, ServiceCard } from './widgets'

import './style.less'

const prefixCls = 'vkm-home'

export interface MobileHomePageProps {
  onEnter?: () => void
  onLogin?: () => void
  onRegister?: () => void
}

/** 移动端首页聚合容器：导航栏 + 两个卡片 widget + 下一步入口 */
export function MobileHomePage(props: MobileHomePageProps) {
  return (
    <div className={prefixCls}>
      <NavBar backIcon={false}>Formvk Platform</NavBar>

      <div className={`${prefixCls}__body`}>
        <ServiceCard />
        <AccountCard onLogin={props.onLogin} onRegister={props.onRegister} />

        <div className={`${prefixCls}__link`} onClick={props.onEnter}>
          下一步
          <IconArrowRight />
        </div>
      </div>
    </div>
  )
}
