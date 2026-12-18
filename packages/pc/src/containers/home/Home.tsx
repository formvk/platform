import { AccountPanel, Hero, ServiceStatus, WorkspacePanel } from './widgets'

import './style.less'

const prefixCls = 'vk-home'

export interface HomeProps {
  onEnter?: () => void
  onLogin?: () => void
  onRegister?: () => void
  onProfile?: () => void
}

/** 首页聚合容器：只负责布局与事件透传，具体内容由 widgets 承担 */
export default function Home(props: HomeProps) {
  return (
    <main className={prefixCls}>
      <Hero />

      <div className={`${prefixCls}__cards`}>
        <ServiceStatus onEnter={props.onEnter} />
        <WorkspacePanel />
        <AccountPanel onLogin={props.onLogin} onProfile={props.onProfile} onRegister={props.onRegister} />
      </div>
    </main>
  )
}
