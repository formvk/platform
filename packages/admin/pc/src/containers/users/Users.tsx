import { CrudTable } from '@formvk/antd'
import { useObserver } from '@formvk/reactive-react'
import { useUsers } from '@platform/admin-core'
import { UserRole } from '@platform/types'
import type { AdminUser } from '@platform/types'
import { message, Switch, Typography } from 'antd'
import { useState } from 'react'

import './style.less'

const { Title } = Typography

const prefixCls = 'va-users'

const roleLabels: Record<UserRole, string> = {
  [UserRole.SuperAdmin]: '超级管理员',
  [UserRole.User]: '普通用户',
}

/** 全局用户权限内容容器：只负责表格与权限开关，布局由 GlobalLayout 提供 */
export default function Users() {
  const users = useUsers()
  const [pendingId, setPendingId] = useState<number>()

  const handleToggle = async (user: AdminUser, checked: boolean) => {
    setPendingId(user.id)

    try {
      await users.togglePermission(user, checked)
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : '更新权限失败')
    } finally {
      setPendingId(undefined)
    }
  }

  const columns = [
    { title: '用户名', dataIndex: 'username', key: 'username' },
    { title: '邮箱', dataIndex: 'email', key: 'email' },
    {
      title: '角色',
      dataIndex: 'role',
      key: 'role',
      render: (role: UserRole) => roleLabels[role],
    },
    {
      title: '创建团队空间',
      dataIndex: 'canCreateTeamWorkspace',
      key: 'canCreateTeamWorkspace',
      render: (_: unknown, record: AdminUser) => (
        <Switch
          checked={record.role === UserRole.SuperAdmin || record.canCreateTeamWorkspace}
          disabled={record.role === UserRole.SuperAdmin}
          loading={pendingId === record.id}
          onChange={checked => void handleToggle(record, checked)}
        />
      ),
    },
    { title: '注册时间', dataIndex: 'createdAt', key: 'createdAt' },
  ]

  return useObserver(() => (
    <div className={prefixCls}>
      <Title level={3}>用户权限</Title>
      <CrudTable<AdminUser> columns={columns} pagination={false} rowKey="id" table={users.table} />
    </div>
  ))
}
