/** 当前工作空间 id 保存在 localStorage，请求拦截器据此附加 x-workspace-id 头 */
const WORKSPACE_ID_KEY = 'platform.workspace.id'

export function readWorkspaceId(): string | undefined {
  try {
    return window.localStorage.getItem(WORKSPACE_ID_KEY) ?? undefined
  } catch {
    return undefined
  }
}

export function saveWorkspaceId(workspaceId: string): void {
  try {
    window.localStorage.setItem(WORKSPACE_ID_KEY, workspaceId)
  } catch {
    // 存储不可用时仅放弃持久化，不阻断切换流程
  }
}

export function clearWorkspaceId(): void {
  try {
    window.localStorage.removeItem(WORKSPACE_ID_KEY)
  } catch {
    // 忽略清理失败
  }
}
