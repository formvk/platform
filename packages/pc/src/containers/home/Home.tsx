import { AccountPanel, Hero, ServiceStatus } from './widgets'

import './style.less'

const prefixCls = 'vk-home'

export interface HomePageProps {
  onEnter?: () => void
  onLogin?: () => void
  onRegister?: () => void
}

/** 首页聚合容器：只负责布局与事件透传，具体内容由 widgets 承担 */
export function HomePage(props: HomePageProps) {
  return (
    <main className={prefixCls}>
      <Hero />

      <div className={`${prefixCls}__cards`}>
        <ServiceStatus onEnter={props.onEnter} />
        <AccountPanel onLogin={props.onLogin} onRegister={props.onRegister} />
      </div>
    </main>
  )
}
