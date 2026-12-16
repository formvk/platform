import { Button, Card, Space, Typography } from 'antd'

import { LoginForm } from './widgets'

import './style.less'

const { Paragraph, Title } = Typography

const prefixCls = 'vk-login'

export interface LoginPageProps {
  onBack?: () => void
  onSuccess?: () => void
  onRegister?: () => void
}

/** 登录聚合容器：卡片骨架 + 表单 widget + 跳转入口 */
export function LoginPage(props: LoginPageProps) {
  return (
    <main className={prefixCls}>
      <Card className={`${prefixCls}__card`}>
        <Title className={`${prefixCls}__title`} level={3}>
          登录
        </Title>
        <Paragraph type="secondary">使用邮箱与密码登录 Formvk Platform。</Paragraph>

        <LoginForm onSuccess={props.onSuccess} />

        <div className={`${prefixCls}__footer`}>
          <Space size={8}>
            <Button type="link" onClick={props.onRegister}>
              还没有账号？去注册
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
