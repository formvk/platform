import { Button, NavBar } from 'antd-mobile'

import { FeatureList, SummaryList } from './widgets'

import './style.less'

const prefixCls = 'vam-home'

export interface HomeProps {
  onEnter?: () => void
}

/** 配置后台移动端首页聚合容器 */
export default function Home(props: HomeProps) {
  return (
    <div className={prefixCls}>
      <NavBar backIcon={false}>Formvk Admin</NavBar>

      <SummaryList />

      <div className={`${prefixCls}__actions`}>
        <Button block onClick={props.onEnter}>
          系统设置
        </Button>
      </div>

      <FeatureList />
    </div>
  )
}
