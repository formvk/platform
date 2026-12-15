import { IconArrowRight } from '@platform/components'
import { useGreeting } from '@platform/core'
import { Button, Card, NavBar } from 'antd-mobile'

import './style.less'

const prefixCls = 'vkm-home'

export interface MobileHomePageProps {
  onEnter?: () => void
}

export function MobileHomePage(props: MobileHomePageProps) {
  const { data, loading, error, reload } = useGreeting()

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

        <div className={`${prefixCls}__link`} onClick={props.onEnter}>
          下一步
          <IconArrowRight />
        </div>
      </div>
    </div>
  )
}
