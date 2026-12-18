import { useObserver } from '@formvk/reactive-react'
import { useAuth } from '@platform/core'
import { Button, Card, Input, NavBar, Toast } from 'antd-mobile'
import { AvatarField } from 'mobile/forms'
import { useState } from 'react'

import './style.less'

const prefixCls = 'vkm-profile'

export interface ProfileProps {
  onBack?: () => void
}

/** 个人中心（移动端）：修改用户名、头像与密码 */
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
      Toast.show('请输入用户名')
      return
    }

    setSavingProfile(true)

    try {
      await auth.updateProfile({ username: trimmed, avatar })
      Toast.show({ icon: 'success', content: '个人资料已更新' })
    } catch (reason) {
      Toast.show({
        icon: 'fail',
        content: reason instanceof Error ? reason.message : '更新资料失败',
      })
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async () => {
    if (!currentPassword) {
      Toast.show('请输入当前密码')
      return
    }

    if (newPassword.length < 8) {
      Toast.show('新密码至少 8 位')
      return
    }

    if (newPassword !== confirmPassword) {
      Toast.show('两次输入的新密码不一致')
      return
    }

    setSavingPassword(true)

    try {
      await auth.updatePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      Toast.show({ icon: 'success', content: '密码已修改' })
    } catch (reason) {
      Toast.show({
        icon: 'fail',
        content: reason instanceof Error ? reason.message : '修改密码失败',
      })
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <div className={prefixCls}>
      <NavBar onBack={props.onBack}>个人中心</NavBar>

      <div className={`${prefixCls}__body`}>
        <Card className={`${prefixCls}__card`} title="基本资料">
          <div className={`${prefixCls}__field`}>
            <div className={`${prefixCls}__label`}>邮箱</div>
            <div className={`${prefixCls}__value`}>{user?.email}</div>
          </div>

          <div className={`${prefixCls}__field`}>
            <div className={`${prefixCls}__label`}>头像</div>
            <AvatarField value={avatar} onChange={setAvatar} />
          </div>

          <div className={`${prefixCls}__field`}>
            <div className={`${prefixCls}__label`}>用户名</div>
            <Input maxLength={30} placeholder="请输入用户名" value={username} onChange={setUsername} />
          </div>

          <Button
            block
            className={`${prefixCls}__action`}
            color="primary"
            loading={savingProfile}
            onClick={() => void handleSaveProfile()}
          >
            保存资料
          </Button>
        </Card>

        <Card className={`${prefixCls}__card`} title="修改密码">
          <div className={`${prefixCls}__field`}>
            <div className={`${prefixCls}__label`}>当前密码</div>
            <Input placeholder="请输入当前密码" type="password" value={currentPassword} onChange={setCurrentPassword} />
          </div>

          <div className={`${prefixCls}__field`}>
            <div className={`${prefixCls}__label`}>新密码</div>
            <Input placeholder="至少 8 位" type="password" value={newPassword} onChange={setNewPassword} />
          </div>

          <div className={`${prefixCls}__field`}>
            <div className={`${prefixCls}__label`}>确认新密码</div>
            <Input
              placeholder="请再次输入新密码"
              type="password"
              value={confirmPassword}
              onChange={setConfirmPassword}
            />
          </div>

          <Button
            block
            className={`${prefixCls}__action`}
            color="primary"
            loading={savingPassword}
            onClick={() => void handleChangePassword()}
          >
            修改密码
          </Button>
        </Card>
      </div>
    </div>
  )
}
