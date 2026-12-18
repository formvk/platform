import { IconArrowRight } from '@platform/components'
import { NavBar } from 'antd-mobile'

import { AccountCard, ServiceCard, WorkspaceCard } from './widgets'

import './style.less'

const prefixCls = 'vkm-home'

export interface HomeProps {
  onEnter?: () => void
  onLogin?: () => void
  onRegister?: () => void
  onProfile?: () => void
}

/** 首页聚合容器：导航栏 + 两个卡片 widget + 下一步入口 */
export default function Home(props: HomeProps) {
  return (
    <div className={prefixCls}>
      <NavBar backIcon={false}>Formvk Platform</NavBar>

      <div className={`${prefixCls}__body`}>
        <ServiceCard />
        <WorkspaceCard />
        <AccountCard onLogin={props.onLogin} onProfile={props.onProfile} onRegister={props.onRegister} />

        <div className={`${prefixCls}__link`} onClick={props.onEnter}>
          下一步
          <IconArrowRight />
        </div>
      </div>
    </div>
  )
}
