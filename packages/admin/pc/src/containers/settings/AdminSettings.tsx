import { adminNavItems } from '@platform/admin-core'
import { Button, Layout, Menu, Typography } from 'antd'

import { SettingList } from './widgets'

import './style.less'

const { Content, Sider } = Layout
const { Paragraph, Title } = Typography

const prefixCls = 'va-settings'

const menuItems = adminNavItems.map(item => ({ key: item.key, label: item.title }))

export interface AdminSettingsPageProps {
  onBack?: () => void
}

/** 配置后台设置聚合容器 */
export function AdminSettingsPage(props: AdminSettingsPageProps) {
  return (
    <Layout className={prefixCls}>
      <Sider theme="light" width={208}>
        <div className={`${prefixCls}__brand`}>Formvk Admin</div>
        <Menu mode="inline" defaultSelectedKeys={['settings']} items={menuItems} />
      </Sider>

      <Content className={`${prefixCls}__content`}>
        <Title level={3}>系统设置</Title>
        <Paragraph type="secondary">路由 /settings，页面位于 @platform/admin-pc 的 containers/settings。</Paragraph>

        <SettingList />

        <div className={`${prefixCls}__actions`}>
          <Button onClick={props.onBack}>返回概览</Button>
        </div>
      </Content>
    </Layout>
  )
}
