import { List } from 'antd-mobile'

import './style.less'

const prefixCls = 'vkm-settings-list'

/** 基础配置列表 */
export function SettingList() {
  return (
    <List className={prefixCls} header="基础配置">
      <List.Item extra="跟随系统">主题</List.Item>
      <List.Item extra="简体中文">语言</List.Item>
      <List.Item extra="浏览器内 PGlite（PostgreSQL）">数据存储</List.Item>
    </List>
  )
}
