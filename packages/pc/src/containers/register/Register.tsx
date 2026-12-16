import { Button, Card, Space, Typography } from 'antd'

import { RegisterForm } from './widgets'

import './style.less'

const { Paragraph, Title } = Typography

const prefixCls = 'vk-register'

export interface RegisterPageProps {
  onBack?: () => void
  onSuccess?: () => void
  onLogin?: () => void
}

/** 注册聚合容器：卡片骨架 + 表单 widget + 跳转入口 */
export function RegisterPage(props: RegisterPageProps) {
  return (
    <main className={prefixCls}>
      <Card className={`${prefixCls}__card`}>
        <Title className={`${prefixCls}__title`} level={3}>
          注册
        </Title>
        <Paragraph type="secondary">使用邮箱注册 Formvk Platform 账号，注册成功后将自动登录。</Paragraph>

        <RegisterForm onSuccess={props.onSuccess} />

        <div className={`${prefixCls}__footer`}>
          <Space size={8}>
            <Button type="link" onClick={props.onLogin}>
              已有账号？去登录
            </Button>
            <Button type="link" onClick={props.onBack}>
              返回首页
            </Button>
          </Space>
        </div>
      </Card>
    </main>
  )
}
