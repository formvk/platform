import { Button, List, NavBar } from 'antd-mobile'

import './style.less'

const prefixCls = 'vkm-settings'

export interface MobileSettingsPageProps {
  onBack?: () => void
}

export function MobileSettingsPage(props: MobileSettingsPageProps) {
  return (
    <div className={prefixCls}>
      <NavBar onBack={props.onBack}>设置</NavBar>

      <div className={`${prefixCls}__body`}>
        <List header="基础配置">
          <List.Item extra="跟随系统">主题</List.Item>
          <List.Item extra="简体中文">语言</List.Item>
          <List.Item extra="浏览器内 SQLite">数据存储</List.Item>
        </List>

        <Button className={`${prefixCls}__action`} block onClick={props.onBack}>
          返回首页
        </Button>
      </div>
    </div>
  )
}
