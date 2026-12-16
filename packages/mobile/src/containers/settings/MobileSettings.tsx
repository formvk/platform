import { Button, NavBar } from 'antd-mobile'

import { SettingList } from './widgets'

import './style.less'

const prefixCls = 'vkm-settings'

export interface MobileSettingsPageProps {
  onBack?: () => void
}

/** 移动端设置聚合容器 */
export function MobileSettingsPage(props: MobileSettingsPageProps) {
  return (
    <div className={prefixCls}>
      <NavBar onBack={props.onBack}>设置</NavBar>

      <div className={`${prefixCls}__body`}>
        <SettingList />

        <Button className={`${prefixCls}__action`} block onClick={props.onBack}>
          返回首页
        </Button>
      </div>
    </div>
  )
}
