import { Button, Card, Descriptions, Typography } from 'antd'

import './style.less'

const { Paragraph, Title } = Typography

const prefixCls = 'vk-settings'

const settingItems = [
  { key: 'theme', label: '主题', children: '跟随系统' },
  { key: 'language', label: '语言', children: '简体中文' },
  { key: 'storage', label: '数据存储', children: '浏览器内 SQLite' },
]

export interface SettingsPageProps {
  onBack?: () => void
}

export function SettingsPage(props: SettingsPageProps) {
  return (
    <main className={prefixCls}>
      <header className={`${prefixCls}__header`}>
        <Title className={`${prefixCls}__title`} level={2}>
          设置
        </Title>
        <Paragraph type="secondary">路由 /settings，页面位于 @platform/pc 的 containers/settings。</Paragraph>
      </header>

      <Card className={`${prefixCls}__card`} title="基础配置">
        <Descriptions column={1} items={settingItems} />
      </Card>

      <div className={`${prefixCls}__actions`}>
        <Button onClick={props.onBack}>返回首页</Button>
      </div>
    </main>
  )
}
