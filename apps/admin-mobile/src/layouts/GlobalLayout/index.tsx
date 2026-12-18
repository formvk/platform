import { useObserver } from '@formvk/reactive-react'
import { navItems, useAuth } from '@platform/admin-core'
import { Button, NavBar, TabBar } from 'antd-mobile'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'

import './style.less'

const prefixCls = 'vam-global-layout'

export interface GlobalLayoutProps {
  children?: ReactNode
}

/** 配置后台移动端全局管理布局：顶部账号、底部菜单与退出入口 */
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
    <div className={prefixCls}>
      <NavBar backIcon={false}>Formvk Admin</NavBar>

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
          const target = navItems.find(item => item.key === key)

          if (target) {
            void navigate(target.path)
          }
        }}
      >
        {navItems.map(item => (
          <TabBar.Item key={item.key} title={item.title} />
        ))}
      </TabBar>
    </div>
  ))
}
