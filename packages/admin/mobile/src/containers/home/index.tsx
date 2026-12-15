import { adminNavItems, useAdminSummary } from '@platform/admin-core'
import { IconArrowRight } from '@platform/components'
import { Button, List, NavBar } from 'antd-mobile'

import './style.less'

const prefixCls = 'vam-home'

export function AdminMobileHomePage() {
  const { data, loading, error, reload } = useAdminSummary()

  return (
    <div className={prefixCls}>
      <NavBar backIcon={false}>Formvk Admin</NavBar>

      <List header="概览">
        <List.Item extra={loading ? '...' : (data?.users ?? '-')}>用户数</List.Item>
        <List.Item extra={loading ? '...' : (data?.forms ?? '-')}>表单数</List.Item>
        <List.Item extra={loading ? '...' : (data?.submissions ?? '-')}>提交量</List.Item>
      </List>

      {error != null ? (
        <div className={`${prefixCls}__error`}>{error instanceof Error ? error.message : '请求失败'}</div>
      ) : null}

      <div className={`${prefixCls}__actions`}>
        <Button block color="primary" loading={loading} onClick={reload}>
          刷新数据
        </Button>
      </div>

      <List header="功能">
        {adminNavItems.map(item => (
          <List.Item key={item.key} extra={<IconArrowRight />}>
            {item.title}
          </List.Item>
        ))}
      </List>
    </div>
  )
}
