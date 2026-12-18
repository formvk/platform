import { useObserver } from '@formvk/reactive-react'
import { useAuth, useWorkspace } from '@platform/core'
import { UserRole, WorkspaceType } from '@platform/types'
import { Button, Card, Input, Modal, Select, Space, Typography } from 'antd'
import { useState } from 'react'

import './style.less'

const { Text } = Typography

const prefixCls = 'vk-home-workspace'

const typeLabels: Record<WorkspaceType, string> = {
  [WorkspaceType.Personal]: '个人',
  [WorkspaceType.Team]: '团队',
}

/** 首页工作空间卡片：切换当前空间、按权限新建团队空间 */
export function WorkspacePanel() {
  const auth = useAuth()
  const workspace = useWorkspace()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  const handleSwitch = async (workspaceId: string) => {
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
        {workspace.error ? (
          <Text className={`${prefixCls}__error`} type="danger">
            工作空间加载失败
          </Text>
        ) : null}

        <Space className={`${prefixCls}__body`} direction="vertical" size={12}>
          <Select
            className={`${prefixCls}__select`}
            loading={workspace.loading}
            options={options}
            placeholder="选择工作空间"
            value={workspace.currentId}
            onChange={handleSwitch}
          />

          {workspace.current ? (
            <Text type="secondary">
              当前：{workspace.current.name}（{typeLabels[workspace.current.type]}）
            </Text>
          ) : null}

          {error ? <Text type="danger">{error}</Text> : null}

          {canCreate ? (
            <Button
              onClick={() => {
                setError(undefined)
                setCreating(true)
              }}
            >
              新建团队空间
            </Button>
          ) : null}
        </Space>

        <Modal
          open={creating}
          title="新建团队空间"
          okText="创建"
          cancelText="取消"
          confirmLoading={submitting}
          onOk={handleCreate}
          onCancel={() => {
            setCreating(false)
            setError(undefined)
          }}
        >
          <Input
            maxLength={50}
            placeholder="请输入团队空间名称（1~50 字）"
            value={name}
            onChange={event => setName(event.target.value)}
          />
          {error ? <Text type="danger">{error}</Text> : null}
        </Modal>
      </Card>
    )
  })
}
