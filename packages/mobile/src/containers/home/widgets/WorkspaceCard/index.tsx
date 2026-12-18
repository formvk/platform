import { useObserver } from '@formvk/reactive-react'
import { useAuth, useWorkspace } from '@platform/core'
import { UserRole, WorkspaceType } from '@platform/types'
import { Button, Card, Input, Selector } from 'antd-mobile'
import { useState } from 'react'

import './style.less'

const prefixCls = 'vkm-home-workspace'

const typeLabels: Record<WorkspaceType, string> = {
  [WorkspaceType.Personal]: '个人',
  [WorkspaceType.Team]: '团队',
}

/** 移动端首页工作空间卡片：切换当前空间、按权限新建团队空间 */
export function WorkspaceCard() {
  const auth = useAuth()
  const workspace = useWorkspace()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  const handleSwitch = async (values: string[]) => {
    const workspaceId = values[0]

    if (!workspaceId) {
      return
    }

    setError(undefined)

    try {
      await workspace.switchTo(workspaceId)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '切换工作空间失败')
    }
  }

  const handleCreate = async () => {
    const trimmed = name.trim()

    if (!trimmed) {
      setError('请输入团队空间名称')
      return
    }

    setSubmitting(true)
    setError(undefined)

    try {
      await workspace.createTeam(trimmed)
      setCreating(false)
      setName('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '创建团队空间失败')
    } finally {
      setSubmitting(false)
    }
  }

  return useObserver(() => {
    if (!auth.user) {
      return null
    }

    const canCreate = auth.user.role === UserRole.SuperAdmin || auth.user.canCreateTeamWorkspace
    const options = workspace.workspaces.map(item => ({
      label: `${item.name}（${typeLabels[item.type]}）`,
      value: item.id,
    }))

    return (
      <Card className={prefixCls} title="当前工作空间">
        {workspace.error ? <div className={`${prefixCls}__error`}>工作空间加载失败</div> : null}

        <Selector
          className={`${prefixCls}__selector`}
          options={options}
          value={workspace.currentId ? [workspace.currentId] : []}
          onChange={handleSwitch}
        />

        {workspace.current ? (
          <div className={`${prefixCls}__tip`}>
            当前：{workspace.current.name}（{typeLabels[workspace.current.type]}）
          </div>
        ) : null}

        {error ? <div className={`${prefixCls}__error`}>{error}</div> : null}

        {canCreate ? (
          creating ? (
            <div className={`${prefixCls}__create`}>
              <Input maxLength={50} placeholder="团队空间名称（1~50 字）" value={name} onChange={setName} />
              <Button block color="primary" loading={submitting} onClick={handleCreate}>
                创建
              </Button>
              <Button
                block
                fill="outline"
                onClick={() => {
                  setCreating(false)
                  setError(undefined)
                }}
              >
                取消
              </Button>
            </div>
          ) : (
            <Button
              className={`${prefixCls}__action`}
              block
              onClick={() => {
                setError(undefined)
                setCreating(true)
              }}
            >
              新建团队空间
            </Button>
          )
        ) : null}
      </Card>
    )
  })
}
