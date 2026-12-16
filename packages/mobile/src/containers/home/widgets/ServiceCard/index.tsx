import { useGreeting } from '@platform/core'
import { Button, Card } from 'antd-mobile'

import './style.less'

const prefixCls = 'vkm-home-service'

/** 服务端联通性卡片 */
export function ServiceCard() {
  const { data, loading, error, reload } = useGreeting()

  return (
    <Card className={prefixCls} title="服务端联通性">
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

      <Button className={`${prefixCls}__action`} block color="primary" loading={loading} onClick={reload}>
        重新请求
      </Button>
    </Card>
  )
}
