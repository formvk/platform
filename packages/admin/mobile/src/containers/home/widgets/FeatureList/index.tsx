import { adminNavItems } from '@platform/admin-core'
import { IconArrowRight } from '@platform/components'
import { List } from 'antd-mobile'

import './style.less'

const prefixCls = 'vam-home-feature'

/** 功能入口列表 */
export function FeatureList() {
  return (
    <List className={prefixCls} header="功能">
      {adminNavItems.map(item => (
        <List.Item key={item.key} extra={<IconArrowRight />}>
          {item.title}
        </List.Item>
      ))}
    </List>
  )
}
