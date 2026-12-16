import { adminNavItems } from '@platform/admin-core'
import { Layout, Menu, Typography } from 'antd'

import { SummaryPanel } from './widgets'

import './style.less'

const { Content, Sider } = Layout
const { Paragraph, Title } = Typography

const prefixCls = 'va-home'

const menuItems = adminNavItems.map(item => ({ key: item.key, label: item.title }))

export interface AdminHomePageProps {
  onEnter?: () => void
}

/** 配置后台首页聚合容器：侧边栏骨架 + 概览 widget */
export function AdminHomePage(props: AdminHomePageProps) {
  return (
    <Layout className={prefixCls}>
      <Sider theme="light" width={208}>
        <div className={`${prefixCls}__brand`}>Formvk Admin</div>
        <Menu mode="inline" defaultSelectedKeys={['overview']} items={menuItems} />
      </Sider>

      <Content className={`${prefixCls}__content`}>
        <Title level={3}>配置后台</Title>
        <Paragraph type="secondary">
          页面位于 @platform/admin-pc，模型与 hooks 位于 @platform/admin-core，共用 @platform/components 的图标。
        </Paragraph>

        <SummaryPanel onEnter={props.onEnter} />
      </Content>
    </Layout>
  )
}
