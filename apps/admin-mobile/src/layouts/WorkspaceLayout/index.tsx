import { useObserver } from '@formvk/reactive-react'
import { useAuth, workspaceNavItems } from '@platform/admin-core'
import { Button, NavBar, TabBar } from 'antd-mobile'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'

import './style.less'

const prefixCls = 'vam-workspace-layout'

export interface WorkspaceLayoutProps {
  workspaceName?: string
  children?: ReactNode
}

/** 配置后台移动端工作空间级布局：空间菜单、当前空间与账号信息 */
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
    <div className={prefixCls}>
      <NavBar backIcon={false}>{props.workspaceName ?? '工作空间'}</NavBar>

      <div className={`${prefixCls}__account`}>
        <span className={`${prefixCls}__user`}>{auth.user?.username || auth.user?.email}</span>
        <Button size="mini" onClick={() => void handleLogout()}>
          退出登录
        </Button>
      </div>

      <div className={`${prefixCls}__content`}>{props.children}</div>

      <TabBar
        activeKey={activeKey}
        onChange={key => {
          const target = workspaceNavItems.find(item => item.key === key)

          if (target) {
            void navigate(target.path)
          }
        }}
      >
        {workspaceNavItems.map(item => (
          <TabBar.Item key={item.key} title={item.title} />
        ))}
      </TabBar>
    </div>
  ))
}
