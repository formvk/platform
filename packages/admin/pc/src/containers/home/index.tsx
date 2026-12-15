import { adminNavItems, useAdminSummary } from '@platform/admin-core'
import { Button, Card, Layout, Menu, Space, Statistic, Typography } from 'antd'

import './style.less'

const { Content, Sider } = Layout
const { Paragraph, Text, Title } = Typography

const prefixCls = 'va-home'

const menuItems = adminNavItems.map(item => ({ key: item.key, label: item.title }))

export interface AdminHomePageProps {
  onEnter?: () => void
}

export function AdminHomePage(props: AdminHomePageProps) {
  const { data, loading, error, reload } = useAdminSummary()

  const stats = [
    { key: 'users', title: '用户数', value: data?.users },
    { key: 'forms', title: '表单数', value: data?.forms },
    { key: 'submissions', title: '提交量', value: data?.submissions },
  ]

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

        {error != null ? <Text type="danger">{error instanceof Error ? error.message : '请求失败'}</Text> : null}

        <Space className={`${prefixCls}__stats`} size={16} wrap>
          {stats.map(item => (
            <Card key={item.key}>
              <Statistic title={item.title} loading={loading} value={item.value ?? 0} />
            </Card>
          ))}
        </Space>

        <div className={`${prefixCls}__actions`}>
          <Space>
            <Button type="primary" loading={loading} onClick={reload}>
              刷新数据
            </Button>
            <Button onClick={props.onEnter}>系统设置</Button>
          </Space>
        </div>
      </Content>
    </Layout>
  )
}
