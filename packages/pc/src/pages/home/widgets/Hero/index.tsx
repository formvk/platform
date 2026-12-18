import { Tag, Typography } from 'antd'

import './style.less'

const { Paragraph, Title } = Typography

const prefixCls = 'vk-home-hero'

/** 首页头部：定位与说明文案 */
export function Hero() {
  return (
    <header className={prefixCls}>
      <Tag color="blue">PC</Tag>
      <Title className={`${prefixCls}__title`} level={2}>
        Formvk Platform
      </Title>
      <Paragraph type="secondary">
        页面位于 @platform/pc，模型与 hooks 位于 @platform/core，公用能力来自 @platform/components 与 @platform/hooks。
      </Paragraph>
    </header>
  )
}
