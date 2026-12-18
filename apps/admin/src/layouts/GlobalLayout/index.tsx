import { useObserver } from '@formvk/reactive-react'
import { navItems, useAuth } from '@platform/admin-core'
import { Button, Layout, Menu, Typography } from 'antd'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'

import './style.less'

const { Content, Header, Sider } = Layout
const { Text } = Typography

const prefixCls = 'va-global-layout'

export interface GlobalLayoutProps {
  children?: ReactNode
}

/** 配置后台全局管理布局：侧边菜单、顶栏账号与退出入口 */
export function GlobalLayout(props: GlobalLayoutProps) {
  const auth = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const activeKey = navItems.find(item => item.path === location.pathname)?.key

  const handleLogout = async () => {
    await auth.logout()
    void navigate('/login', { replace: true })
  }

  return useObserver(() => (
    <Layout className={prefixCls}>
      <Sider theme="light" width={208}>
        <div className={`${prefixCls}__brand`}>Formvk Admin</div>
        <Menu
          items={navItems.map(item => ({ key: item.key, label: item.title }))}
          mode="inline"
          selectedKeys={activeKey ? [activeKey] : []}
          onClick={({ key }) => {
            const target = navItems.find(item => item.key === key)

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
