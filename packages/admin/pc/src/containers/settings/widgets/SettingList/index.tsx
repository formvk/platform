import { Card, Descriptions } from 'antd'

import './style.less'

const prefixCls = 'va-settings-list'

const settingItems = [
  { key: 'audit', label: '操作审计', children: '开启' },
  { key: 'language', label: '界面语言', children: '简体中文' },
  { key: 'storage', label: '数据存储', children: '浏览器内 PGlite（PostgreSQL）' },
]

/** 配置后台基础配置列表 */
export function SettingList() {
  return (
    <Card className={prefixCls} title="基础配置">
      <Descriptions column={1} items={settingItems} />
    </Card>
  )
}
