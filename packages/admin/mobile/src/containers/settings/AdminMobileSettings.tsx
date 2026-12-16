import { Button, NavBar } from 'antd-mobile'

import { SettingList } from './widgets'

import './style.less'

const prefixCls = 'vam-settings'

export interface AdminMobileSettingsPageProps {
  onBack?: () => void
}

/** 配置后台移动端设置聚合容器 */
export function AdminMobileSettingsPage(props: AdminMobileSettingsPageProps) {
  return (
    <div className={prefixCls}>
      <NavBar onBack={props.onBack}>系统设置</NavBar>

      <div className={`${prefixCls}__body`}>
        <SettingList />

        <Button className={`${prefixCls}__action`} block onClick={props.onBack}>
          返回概览
        </Button>
      </div>
    </div>
  )
}
