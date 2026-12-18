import { useObserver } from '@formvk/reactive-react'
import { useAuth } from '@platform/core'
import { Button, Card, Form, Input, message, Space, Typography } from 'antd'
import { AvatarField } from 'pc/forms'
import { useState } from 'react'

import './style.less'

const { Paragraph, Text, Title } = Typography

const prefixCls = 'vk-profile'

export interface ProfileProps {
  onBack?: () => void
}

/** 个人中心：修改用户名、头像与密码 */
export default function Profile(props: ProfileProps) {
  const auth = useAuth()
  const user = useObserver(() => auth.user)
  const [username, setUsername] = useState(user?.username ?? '')
  const [avatar, setAvatar] = useState(user?.avatar ?? '')
  const [savingProfile, setSavingProfile] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)

  const handleSaveProfile = async () => {
    const trimmed = username.trim()

    if (!trimmed) {
      message.warning('请输入用户名')
      return
    }

    setSavingProfile(true)

    try {
      await auth.updateProfile({ username: trimmed, avatar })
      message.success('个人资料已更新')
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : '更新资料失败')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async () => {
    if (!currentPassword) {
      message.warning('请输入当前密码')
      return
    }

    if (newPassword.length < 8) {
      message.warning('新密码至少 8 位')
      return
    }

    if (newPassword !== confirmPassword) {
      message.warning('两次输入的新密码不一致')
      return
    }

    setSavingPassword(true)

    try {
      await auth.updatePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      message.success('密码已修改')
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : '修改密码失败')
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <main className={prefixCls}>
      <header className={`${prefixCls}__header`}>
        <Title className={`${prefixCls}__title`} level={2}>
          个人中心
        </Title>
        <Paragraph type="secondary">修改用户名、头像与登录密码。</Paragraph>
      </header>

      <Card className={`${prefixCls}__card`} title="基本资料">
        <Form layout="vertical">
          <Form.Item label="邮箱">
            <Text>{user?.email}</Text>
          </Form.Item>
          <Form.Item label="头像">
            <AvatarField value={avatar} onChange={setAvatar} />
          </Form.Item>
          <Form.Item label="用户名" required>
            <Input
              maxLength={30}
              placeholder="请输入用户名"
              value={username}
              onChange={event => setUsername(event.target.value)}
            />
          </Form.Item>
          <Form.Item>
            <Button loading={savingProfile} type="primary" onClick={() => void handleSaveProfile()}>
              保存资料
            </Button>
          </Form.Item>
        </Form>
      </Card>

      <Card className={`${prefixCls}__card`} title="修改密码">
        <Form layout="vertical">
          <Form.Item label="当前密码" required>
            <Input.Password
              autoComplete="current-password"
              placeholder="请输入当前密码"
              value={currentPassword}
              onChange={event => setCurrentPassword(event.target.value)}
            />
          </Form.Item>
          <Form.Item label="新密码" required>
            <Input.Password
              autoComplete="new-password"
              placeholder="至少 8 位"
              value={newPassword}
              onChange={event => setNewPassword(event.target.value)}
            />
          </Form.Item>
          <Form.Item label="确认新密码" required>
            <Input.Password
              autoComplete="new-password"
              placeholder="请再次输入新密码"
              value={confirmPassword}
              onChange={event => setConfirmPassword(event.target.value)}
            />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button loading={savingPassword} type="primary" onClick={() => void handleChangePassword()}>
                修改密码
              </Button>
              <Button onClick={props.onBack}>返回首页</Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </main>
  )
}
