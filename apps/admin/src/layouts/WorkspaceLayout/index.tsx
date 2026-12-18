import { useObserver } from '@formvk/reactive-react'
import { useAuth, workspaceNavItems } from '@platform/admin-core'
import { Button, Layout, Menu, Typography } from 'antd'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'

import './style.less'

const { Content, Header, Sider } = Layout
const { Text } = Typography

const prefixCls = 'va-workspace-layout'

export interface WorkspaceLayoutProps {
  workspaceName?: string
  children?: ReactNode
}

/** 配置后台工作空间级布局：空间菜单、当前空间与账号信息 */
export function WorkspaceLayout(props: WorkspaceLayoutProps) {
  const auth = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const activeKey = workspaceNavItems.find(item => item.path === location.pathname)?.key

  const handleLogout = async () => {
    await auth.logout()
    void navigate('/login', { replace: true })
  }

  return useObserver(() => (
    <Layout className={prefixCls}>
      <Sider theme="light" width={208}>
        <div className={`${prefixCls}__brand`}>{props.workspaceName ?? 'Formvk Workspace'}</div>
        <Menu
          items={workspaceNavItems.map(item => ({ key: item.key, label: item.title }))}
          mode="inline"
          selectedKeys={activeKey ? [activeKey] : []}
          onClick={({ key }) => {
            const target = workspaceNavItems.find(item => item.key === key)

            if (target) {
              void navigate(target.path)
            }
          }}
        />
      </Sider>

      <Layout>
        <Header className={`${prefixCls}__header`}>
          <Text>{auth.user?.username || auth.user?.email}</Text>
          <Button onClick={() => void handleLogout()}>退出登录</Button>
        </Header>

        <Content className={`${prefixCls}__content`}>{props.children}</Content>
      </Layout>
    </Layout>
  ))
}
