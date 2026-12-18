import { Card, Descriptions } from 'antd'

import './style.less'

const prefixCls = 'vk-settings-list'

const settingItems = [
  { key: 'theme', label: '主题', children: '跟随系统' },
  { key: 'language', label: '语言', children: '简体中文' },
  { key: 'storage', label: '数据存储', children: '浏览器内 PGlite（PostgreSQL）' },
]

/** 基础配置列表 */
export function SettingList() {
  return (
    <Card className={prefixCls} title="基础配置">
      <Descriptions column={1} items={settingItems} />
    </Card>
  )
}
