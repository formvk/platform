import { useObserver } from '@formvk/reactive-react'
import { useAdminSummary } from '@platform/admin-core'
import { Button, List } from 'antd-mobile'

import './style.less'

const prefixCls = 'vam-home-summary'

/** 概览数据与刷新入口：订阅概览模型 */
export function SummaryList() {
  const summary = useAdminSummary()

  return useObserver(() => (
    <>
      <List className={prefixCls} header="概览">
        <List.Item extra={summary.loading ? '...' : (summary.data?.users ?? '-')}>用户数</List.Item>
        <List.Item extra={summary.loading ? '...' : (summary.data?.forms ?? '-')}>表单数</List.Item>
        <List.Item extra={summary.loading ? '...' : (summary.data?.submissions ?? '-')}>提交量</List.Item>
      </List>

      {summary.error != null ? (
        <div className={`${prefixCls}__error`}>
          {summary.error instanceof Error ? summary.error.message : '请求失败'}
        </div>
      ) : null}

      <div className={`${prefixCls}__actions`}>
        <Button block color="primary" loading={summary.loading} onClick={() => void summary.load()}>
          刷新数据
        </Button>
      </div>
    </>
  ))
}
