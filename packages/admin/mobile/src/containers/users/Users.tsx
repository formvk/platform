import { useObserver } from '@formvk/reactive-react'
import { useUsers } from '@platform/admin-core'
import { UserRole } from '@platform/types'
import type { AdminUser } from '@platform/types'
import { Card, SpinLoading, Switch, Toast } from 'antd-mobile'
import { useEffect, useState } from 'react'

import './style.less'

const prefixCls = 'vam-users'

const roleLabels: Record<UserRole, string> = {
  [UserRole.SuperAdmin]: '超级管理员',
  [UserRole.User]: '普通用户',
}

/** 全局用户权限内容容器（移动端）：布局由 GlobalLayout 提供 */
export default function Users() {
  const users = useUsers()
  const [pendingId, setPendingId] = useState<number>()
  const records = useObserver(() => users.table.records)
  const loading = useObserver(() => users.table.loading)

  useEffect(() => {
    void users.table.onSearch()
  }, [users])

  const handleToggle = async (user: AdminUser, checked: boolean) => {
    setPendingId(user.id)

    try {
      await users.togglePermission(user, checked)
    } catch (reason) {
      Toast.show({
        icon: 'fail',
        content: reason instanceof Error ? reason.message : '更新权限失败',
      })
    } finally {
      setPendingId(undefined)
    }
  }

  return (
    <div className={`${prefixCls}__body`}>
      {loading && records.length === 0 ? (
        <div className={`${prefixCls}__loading`}>
          <SpinLoading />
        </div>
      ) : null}

      {records.map(user => (
        <Card key={user.id} className={`${prefixCls}__card`}>
          <div className={`${prefixCls}__email`}>{user.username || user.email}</div>
          <div className={`${prefixCls}__meta`}>
            {user.email} · {roleLabels[user.role]} · 注册于 {user.createdAt}
          </div>
          <div className={`${prefixCls}__permission`}>
            <span>允许创建团队空间</span>
            <Switch
              checked={user.role === UserRole.SuperAdmin || user.canCreateTeamWorkspace}
              disabled={user.role === UserRole.SuperAdmin || pendingId === user.id}
              onChange={checked => void handleToggle(user, checked)}
            />
          </div>
        </Card>
      ))}

      {!loading && records.length === 0 ? <div className={`${prefixCls}__tip`}>暂无用户</div> : null}
    </div>
  )
}
