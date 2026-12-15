import { Button, List, NavBar } from 'antd-mobile'

import './style.less'

const prefixCls = 'vam-settings'

export interface AdminMobileSettingsPageProps {
  onBack?: () => void
}

export function AdminMobileSettingsPage(props: AdminMobileSettingsPageProps) {
  return (
    <div className={prefixCls}>
      <NavBar onBack={props.onBack}>系统设置</NavBar>

      <div className={`${prefixCls}__body`}>
        <List header="基础配置">
          <List.Item extra="开启">操作审计</List.Item>
          <List.Item extra="简体中文">界面语言</List.Item>
          <List.Item extra="浏览器内 SQLite">数据存储</List.Item>
        </List>

        <Button className={`${prefixCls}__action`} block onClick={props.onBack}>
          返回概览
        </Button>
      </div>
    </div>
  )
}
