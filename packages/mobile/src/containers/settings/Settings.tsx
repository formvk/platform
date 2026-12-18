import { Button, NavBar } from 'antd-mobile'

import { SettingList, WorkspaceManagerCard } from './widgets'

import './style.less'

const prefixCls = 'vkm-settings'

export interface SettingsProps {
  onBack?: () => void
}

/** 设置聚合容器 */
export default function Settings(props: SettingsProps) {
  return (
    <div className={prefixCls}>
      <NavBar onBack={props.onBack}>设置</NavBar>

      <div className={`${prefixCls}__body`}>
        <WorkspaceManagerCard />

        <SettingList />

        <Button className={`${prefixCls}__action`} block onClick={props.onBack}>
          返回首页
        </Button>
      </div>
    </div>
  )
}
