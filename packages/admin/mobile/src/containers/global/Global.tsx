import { useObserver } from '@formvk/reactive-react'
import { useSummary } from '@platform/admin-core'
import { Card, SpinLoading } from 'antd-mobile'
import { useEffect } from 'react'

import './style.less'

const prefixCls = 'vam-global'

/** 全局概览内容容器（移动端）：布局由 GlobalLayout 提供 */
export default function Global() {
  const summary = useSummary()

  useEffect(() => {
    void summary.load()
  }, [summary])

  return useObserver(() => (
    <div className={`${prefixCls}__body`}>
      {summary.error ? <div className={`${prefixCls}__error`}>全局概览加载失败</div> : null}
      {summary.loading && !summary.data ? (
        <div className={`${prefixCls}__loading`}>
          <SpinLoading />
        </div>
      ) : null}

      {summary.data ? (
        <>
          <Card title="用户数">
            <div className={`${prefixCls}__value`}>{summary.data.users}</div>
          </Card>
          <Card title="个人工作空间">
            <div className={`${prefixCls}__value`}>{summary.data.personalWorkspaces}</div>
          </Card>
          <Card title="团队工作空间">
            <div className={`${prefixCls}__value`}>{summary.data.teamWorkspaces}</div>
          </Card>
        </>
      ) : null}
    </div>
  ))
}
