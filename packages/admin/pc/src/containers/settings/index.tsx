import { adminNavItems } from '@platform/admin-core'
import { Button, Card, Descriptions, Layout, Menu, Typography } from 'antd'

import './style.less'

const { Content, Sider } = Layout
const { Paragraph, Title } = Typography

const prefixCls = 'va-settings'

const menuItems = adminNavItems.map(item => ({ key: item.key, label: item.title }))

const settingItems = [
  { key: 'audit', label: '操作审计', children: '开启' },
  { key: 'language', label: '界面语言', children: '简体中文' },
  { key: 'storage', label: '数据存储', children: '浏览器内 SQLite' },
]

export interface AdminSettingsPageProps {
  onBack?: () => void
}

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

        <Card className={`${prefixCls}__card`} title="基础配置">
          <Descriptions column={1} items={settingItems} />
        </Card>

        <div className={`${prefixCls}__actions`}>
          <Button onClick={props.onBack}>返回概览</Button>
        </div>
      </Content>
    </Layout>
  )
}
