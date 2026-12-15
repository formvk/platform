import { IconArrowRight } from '@platform/components'
import { useAuth, useGreeting } from '@platform/core'
import { Button, Card, NavBar } from 'antd-mobile'
import { useState } from 'react'

import './style.less'

const prefixCls = 'vkm-home'

export interface MobileHomePageProps {
  onEnter?: () => void
  onLogin?: () => void
  onRegister?: () => void
}

export function MobileHomePage(props: MobileHomePageProps) {
  const { data, loading, error, reload } = useGreeting()
  const { user, loading: authLoading, logout } = useAuth()
  const [loggingOut, setLoggingOut] = useState(false)

  const handleLogout = async () => {
    setLoggingOut(true)

    try {
      await logout()
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <div className={prefixCls}>
      <NavBar backIcon={false}>Formvk Platform</NavBar>

      <div className={`${prefixCls}__body`}>
        <Card title="服务端联通性">
          {loading ? <div className={`${prefixCls}__tip`}>正在请求 /api/hello ...</div> : null}
          {!loading && error != null ? (
            <div className={`${prefixCls}__error`}>{error instanceof Error ? error.message : '请求失败'}</div>
          ) : null}
          {!loading && error == null && data ? (
            <>
              <div className={`${prefixCls}__message`}>{data.message}</div>
              <div className={`${prefixCls}__tip`}>服务端时间：{data.time}</div>
            </>
          ) : null}
        </Card>

        <Button className={`${prefixCls}__action`} block color="primary" loading={loading} onClick={reload}>
          重新请求
        </Button>

        <Card title="账号">
          {authLoading ? <div className={`${prefixCls}__tip`}>正在读取登录状态…</div> : null}
          {!authLoading && user ? (
            <>
              <div className={`${prefixCls}__message`}>{user.email}</div>
              <div className={`${prefixCls}__tip`}>已登录</div>
            </>
          ) : null}
          {!authLoading && !user ? (
            <div className={`${prefixCls}__tip`}>未登录，注册或登录后可保存表单数据。</div>
          ) : null}
        </Card>

        {!authLoading && user ? (
          <Button className={`${prefixCls}__action`} block loading={loggingOut} onClick={handleLogout}>
            退出登录
          </Button>
        ) : null}

        {!authLoading && !user ? (
          <>
            <Button className={`${prefixCls}__action`} block color="primary" onClick={props.onLogin}>
              登录
            </Button>
            <Button className={`${prefixCls}__action`} block onClick={props.onRegister}>
              注册
            </Button>
          </>
        ) : null}

        <div className={`${prefixCls}__link`} onClick={props.onEnter}>
          下一步
          <IconArrowRight />
        </div>
      </div>
    </div>
  )
}
