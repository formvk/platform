import { useObserver } from '@formvk/reactive-react'
import { useAuth } from '@platform/core'
import { Button, Card } from 'antd-mobile'
import { useState } from 'react'

import './style.less'

const prefixCls = 'vkm-home-account'

export interface AccountCardProps {
  onLogin?: () => void
  onRegister?: () => void
  onProfile?: () => void
}

/** 账号卡片：订阅登录态模型并给出登录 / 退出入口 */
export function AccountCard(props: AccountCardProps) {
  const auth = useAuth()
  const [loggingOut, setLoggingOut] = useState(false)

  const handleLogout = async () => {
    setLoggingOut(true)

    try {
      await auth.logout()
    } finally {
      setLoggingOut(false)
    }
  }

  return useObserver(() => (
    <Card className={prefixCls} title="账号">
      {auth.loading ? <div className={`${prefixCls}__tip`}>正在读取登录状态…</div> : null}

      {!auth.loading && auth.user ? (
        <>
          <div className={`${prefixCls}__message`}>{auth.user.username}</div>
          <div className={`${prefixCls}__tip`}>{auth.user.email} · 已登录</div>
          <Button className={`${prefixCls}__action`} block color="primary" onClick={props.onProfile}>
            个人中心
          </Button>
          <Button className={`${prefixCls}__action`} block loading={loggingOut} onClick={handleLogout}>
            退出登录
          </Button>
        </>
      ) : null}

      {!auth.loading && !auth.user ? (
        <>
          <div className={`${prefixCls}__tip`}>未登录，注册或登录后可保存表单数据。</div>
          <Button className={`${prefixCls}__action`} block color="primary" onClick={props.onLogin}>
            登录
          </Button>
          <Button className={`${prefixCls}__action`} block onClick={props.onRegister}>
            注册
          </Button>
        </>
      ) : null}
    </Card>
  ))
}
