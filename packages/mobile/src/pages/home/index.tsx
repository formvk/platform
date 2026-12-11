import { IconArrowRight } from '@platform/components'
import { useGreeting } from '@platform/core'
import { Button, Card, NavBar } from 'antd-mobile'

import './style.less'

export function MobileHomePage() {
  const { data, loading, error, reload } = useGreeting()

  return (
    <div className="mobile-home">
      <NavBar backIcon={false}>Formvk Platform</NavBar>

      <div className="mobile-home__body">
        <Card title="服务端联通性">
          {loading ? <div className="mobile-home__tip">正在请求 /api/hello ...</div> : null}
          {!loading && error != null ? (
            <div className="mobile-home__error">{error instanceof Error ? error.message : '请求失败'}</div>
          ) : null}
          {!loading && error == null && data ? (
            <>
              <div className="mobile-home__message">{data.message}</div>
              <div className="mobile-home__tip">服务端时间：{data.time}</div>
            </>
          ) : null}
        </Card>

        <Button className="mobile-home__action" block color="primary" loading={loading} onClick={reload}>
          重新请求
        </Button>

        <div className="mobile-home__link">
          下一步
          <IconArrowRight />
        </div>
      </div>
    </div>
  )
}
