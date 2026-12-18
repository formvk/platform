import { List } from 'antd-mobile'

import './style.less'

const prefixCls = 'vam-settings-list'

/** 配置后台基础配置列表 */
export function SettingList() {
  return (
    <List className={prefixCls} header="基础配置">
      <List.Item extra="开启">操作审计</List.Item>
      <List.Item extra="简体中文">界面语言</List.Item>
      <List.Item extra="浏览器内 PGlite（PostgreSQL）">数据存储</List.Item>
    </List>
  )
}
