import { adminNavItems, useAdminSummary } from '@platform/admin-core'
import { IconArrowRight } from '@platform/components'
import { Button, List, NavBar, Space } from 'antd-mobile'

import './style.less'

const prefixCls = 'vam-home'

export interface AdminMobileHomePageProps {
  onEnter?: () => void
}

export function AdminMobileHomePage(props: AdminMobileHomePageProps) {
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
        <Space direction="vertical" block>
          <Button block color="primary" loading={loading} onClick={reload}>
            刷新数据
          </Button>
          <Button block onClick={props.onEnter}>
            系统设置
          </Button>
        </Space>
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
