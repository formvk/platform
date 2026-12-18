import { Button, Typography } from 'antd'

import { SettingList, WorkspaceManager } from './widgets'

import './style.less'

const { Paragraph, Title } = Typography

const prefixCls = 'vk-settings'

export interface SettingsProps {
  onBack?: () => void
}

/** 设置聚合容器：头部 + 配置列表 widget + 返回入口 */
export default function Settings(props: SettingsProps) {
  return (
    <main className={prefixCls}>
      <header className={`${prefixCls}__header`}>
        <Title className={`${prefixCls}__title`} level={2}>
          设置
        </Title>
        <Paragraph type="secondary">路由 /settings，页面位于 @platform/pc 的 containers/settings。</Paragraph>
      </header>

      <WorkspaceManager />

      <SettingList />

      <div className={`${prefixCls}__actions`}>
        <Button onClick={props.onBack}>返回首页</Button>
      </div>
    </main>
  )
}
