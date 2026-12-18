import { CrudTable } from '@formvk/antd'
import { useObserver } from '@formvk/reactive-react'
import { useAuth, useWorkspace } from '@platform/core'
import { WorkspaceRole } from '@platform/types'
import type { WorkspaceMember } from '@platform/types'
import { Button, Card, Input, Space, Typography } from 'antd'
import { useEffect, useState } from 'react'

import './style.less'

const { Text } = Typography

const prefixCls = 'vk-settings-workspace'

const roleLabels: Record<WorkspaceRole, string> = {
  [WorkspaceRole.Owner]: '所有者',
  [WorkspaceRole.Admin]: '管理员',
  [WorkspaceRole.Member]: '成员',
}

/** 设置页工作空间管理：改名、成员与管理员管理、所有权转让、退出空间 */
export function WorkspaceManager() {
  const auth = useAuth()
  const workspace = useWorkspace()
  const currentId = useObserver(() => workspace.currentId)
  const current = useObserver(() => workspace.current)
  const isTeam = useObserver(() => workspace.isTeam)
  const canManageMembers = useObserver(() => workspace.canManageMembers)
  const isOwner = useObserver(() => workspace.isOwner)
  const records = useObserver(() => workspace.membersTable.records)
  const [draft, setDraft] = useState<{ workspaceId?: string; value: string }>({
    workspaceId: currentId,
    value: current?.name ?? '',
  })
  const [memberEmail, setMemberEmail] = useState('')
  const [feedback, setFeedback] = useState<{ workspaceId?: string; error?: string; message?: string }>({
    workspaceId: currentId,
  })

  const renameValue = draft.workspaceId === currentId ? draft.value : (current?.name ?? '')
  const error = feedback.workspaceId === currentId ? feedback.error : undefined
  const message = feedback.workspaceId === currentId ? feedback.message : undefined

  useEffect(() => {
    if (currentId) {
      void workspace.membersTable.onSearch()
    }
  }, [currentId, workspace])

  const setRenameValue = (value: string) => {
    setDraft({ workspaceId: currentId, value })
  }

  const showFeedback = (next: { error?: string; message?: string }) => {
    setFeedback({ workspaceId: currentId, ...next })
  }

  const run = async (action: () => Promise<void>, successMessage?: string) => {
    showFeedback({})

    try {
      await action()

      if (successMessage) {
        showFeedback({ message: successMessage })
      }
    } catch (reason) {
      showFeedback({ error: reason instanceof Error ? reason.message : '操作失败' })
    }
  }

  const handleRename = async () => {
    const trimmed = renameValue.trim()

    if (!trimmed) {
      showFeedback({ error: '请输入工作空间名称' })
      return
    }

    await run(() => workspace.renameCurrent(trimmed).then(() => undefined), '名称已更新')
  }

  const handleAddMember = async () => {
    const email = memberEmail.trim()

    if (!email) {
      showFeedback({ error: '请输入成员邮箱' })
      return
    }

    await run(() => workspace.addMember(email), '成员已添加')
    setMemberEmail('')
  }

  const columns = [
    { title: '邮箱', dataIndex: 'email', key: 'email' },
    {
      title: '角色',
      dataIndex: 'role',
      key: 'role',
      render: (role: WorkspaceRole) => roleLabels[role],
    },
    { title: '加入时间', dataIndex: 'joinedAt', key: 'joinedAt' },
    {
      title: '操作',
      key: 'actions',
      render: (_: unknown, record: WorkspaceMember) => {
        const isSelf = record.userId === auth.user?.id
        const canOperate = canManageMembers && !isSelf && record.role !== WorkspaceRole.Owner

        return (
          <Space size={8}>
            {canOperate && record.role === WorkspaceRole.Member ? (
              <Button size="small" onClick={() => void run(() => workspace.promote(record.userId), '已设为管理员')}>
                设为管理员
              </Button>
            ) : null}
            {canOperate && record.role === WorkspaceRole.Admin ? (
              <Button size="small" onClick={() => void run(() => workspace.demote(record.userId), '已取消管理员')}>
                取消管理员
              </Button>
            ) : null}
            {canOperate ? (
              <Button
                size="small"
                danger
                onClick={() => void run(() => workspace.removeMember(record.userId), '成员已移除')}
              >
                移除
              </Button>
            ) : null}
            {isOwner && !isSelf && record.role !== WorkspaceRole.Owner ? (
              <Button size="small" onClick={() => void run(() => workspace.transfer(record.userId), '所有权已转让')}>
                转让所有权
              </Button>
            ) : null}
          </Space>
        )
      },
    },
  ]

  return useObserver(() => {
    if (!auth.user) {
      return null
    }

    if (!current) {
      return null
    }

    const canRename = isTeam ? canManageMembers : current.role === WorkspaceRole.Owner
    const canLeave = isTeam && current.role !== WorkspaceRole.Owner

    return (
      <Card className={prefixCls} title="工作空间管理">
        <Space className={`${prefixCls}__body`} direction="vertical" size={16}>
          <div className={`${prefixCls}__row`}>
            <Text strong>空间名称</Text>
            <Space>
              <Input
                disabled={!canRename}
                maxLength={50}
                value={renameValue}
                onChange={event => setRenameValue(event.target.value)}
              />
              {canRename ? <Button onClick={handleRename}>保存</Button> : null}
            </Space>
          </div>

          {!isTeam ? <Text type="secondary">个人空间仅本人可访问，不能添加成员或转让。</Text> : null}

          {isTeam && canManageMembers ? (
            <div className={`${prefixCls}__row`}>
              <Text strong>添加成员</Text>
              <Space>
                <Input
                  placeholder="输入已注册用户邮箱"
                  value={memberEmail}
                  onChange={event => setMemberEmail(event.target.value)}
                />
                <Button onClick={handleAddMember}>添加</Button>
              </Space>
            </div>
          ) : null}

          {error ? <Text type="danger">{error}</Text> : null}
          {message ? <Text type="success">{message}</Text> : null}

          {isTeam ? (
            <CrudTable<WorkspaceMember>
              columns={columns}
              pagination={false}
              rowKey="userId"
              table={workspace.membersTable}
            />
          ) : null}

          {!isTeam && records.length > 0 ? (
            <Text type="secondary">当前成员：{records.map(item => item.email).join('、')}</Text>
          ) : null}

          {canLeave ? (
            <Button danger onClick={() => void run(() => workspace.leave(), '已退出工作空间')}>
              退出工作空间
            </Button>
          ) : null}

          {isTeam && current.role === WorkspaceRole.Owner ? (
            <Text type="secondary">所有者需先将所有权转让给其他成员后才能退出。</Text>
          ) : null}
        </Space>
      </Card>
    )
  })
}
