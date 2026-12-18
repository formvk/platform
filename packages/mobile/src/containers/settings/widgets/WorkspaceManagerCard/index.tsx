import { useObserver } from '@formvk/reactive-react'
import { useAuth, useWorkspace } from '@platform/core'
import { WorkspaceRole } from '@platform/types'
import { Button, Card, Input } from 'antd-mobile'
import { useEffect, useState } from 'react'

import './style.less'

const prefixCls = 'vkm-settings-workspace'

const roleLabels: Record<WorkspaceRole, string> = {
  [WorkspaceRole.Owner]: '所有者',
  [WorkspaceRole.Admin]: '管理员',
  [WorkspaceRole.Member]: '成员',
}

/** 移动端设置页工作空间管理：改名、成员卡片列表、管理员与转让操作 */
export function WorkspaceManagerCard() {
  const auth = useAuth()
  const workspace = useWorkspace()
  const currentId = useObserver(() => workspace.currentId)
  const current = useObserver(() => workspace.current)
  const isTeam = useObserver(() => workspace.isTeam)
  const canManageMembers = useObserver(() => workspace.canManageMembers)
  const isOwner = useObserver(() => workspace.isOwner)
  const records = useObserver(() => workspace.membersTable.records)
  const loading = useObserver(() => workspace.membersTable.loading)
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

  return useObserver(() => {
    if (!auth.user || !current) {
      return null
    }

    const canRename = isTeam ? canManageMembers : current.role === WorkspaceRole.Owner
    const canLeave = isTeam && current.role !== WorkspaceRole.Owner

    return (
      <Card className={prefixCls} title="工作空间管理">
        <div className={`${prefixCls}__section`}>
          <div className={`${prefixCls}__label`}>空间名称</div>
          <div className={`${prefixCls}__row`}>
            <Input disabled={!canRename} maxLength={50} value={renameValue} onChange={setRenameValue} />
            {canRename ? (
              <Button size="small" color="primary" onClick={handleRename}>
                保存
              </Button>
            ) : null}
          </div>
        </div>

        {!isTeam ? <div className={`${prefixCls}__tip`}>个人空间仅本人可访问，不能添加成员或转让。</div> : null}

        {isTeam && canManageMembers ? (
          <div className={`${prefixCls}__section`}>
            <div className={`${prefixCls}__label`}>添加成员</div>
            <div className={`${prefixCls}__row`}>
              <Input placeholder="输入已注册用户邮箱" value={memberEmail} onChange={setMemberEmail} />
              <Button size="small" color="primary" onClick={handleAddMember}>
                添加
              </Button>
            </div>
          </div>
        ) : null}

        {error ? <div className={`${prefixCls}__error`}>{error}</div> : null}
        {message ? <div className={`${prefixCls}__success`}>{message}</div> : null}

        {isTeam ? (
          <div className={`${prefixCls}__members`}>
            {loading ? <div className={`${prefixCls}__tip`}>正在加载成员…</div> : null}

            {records.map(member => {
              const isSelf = member.userId === auth.user?.id
              const canOperate = canManageMembers && !isSelf && member.role !== WorkspaceRole.Owner

              return (
                <div key={member.userId} className={`${prefixCls}__member`}>
                  <div className={`${prefixCls}__member-email`}>{member.email}</div>
                  <div className={`${prefixCls}__member-role`}>
                    {roleLabels[member.role]}
                    {isSelf ? '（我）' : ''}
                  </div>

                  <div className={`${prefixCls}__member-actions`}>
                    {canOperate && member.role === WorkspaceRole.Member ? (
                      <Button
                        size="mini"
                        onClick={() => void run(() => workspace.promote(member.userId), '已设为管理员')}
                      >
                        设为管理员
                      </Button>
                    ) : null}
                    {canOperate && member.role === WorkspaceRole.Admin ? (
                      <Button
                        size="mini"
                        onClick={() => void run(() => workspace.demote(member.userId), '已取消管理员')}
                      >
                        取消管理员
                      </Button>
                    ) : null}
                    {canOperate ? (
                      <Button
                        size="mini"
                        color="danger"
                        onClick={() => void run(() => workspace.removeMember(member.userId), '成员已移除')}
                      >
                        移除
                      </Button>
                    ) : null}
                    {isOwner && !isSelf && member.role !== WorkspaceRole.Owner ? (
                      <Button
                        size="mini"
                        color="warning"
                        onClick={() => void run(() => workspace.transfer(member.userId), '所有权已转让')}
                      >
                        转让所有权
                      </Button>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        ) : null}

        {canLeave ? (
          <Button
            className={`${prefixCls}__leave`}
            block
            color="danger"
            onClick={() => void run(() => workspace.leave(), '已退出工作空间')}
          >
            退出工作空间
          </Button>
        ) : null}

        {isTeam && current.role === WorkspaceRole.Owner ? (
          <div className={`${prefixCls}__tip`}>所有者需先将所有权转让给其他成员后才能退出。</div>
        ) : null}
      </Card>
    )
  })
}
