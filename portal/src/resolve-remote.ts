/** 四个远端应用及其在 URL 中的路径前缀 */
const appBases = {
  pc: '/platform/pc',
  m: '/platform/m',
  admin: '/platform/admin/pc',
  adminM: '/platform/admin/m',
} as const

export type RemoteApp = keyof typeof appBases

/**
 * 具体端路径按段边界命中；其余 /platform 命名空间（聚合入口及其子路径）不改 URL，按设备选择端：
 * - /platform/pc、/platform/m、/platform/admin/pc、/platform/admin/m 直接命中
 * - /platform 与其子路径（如 /platform/settings）在 pc / m 之间按设备选择
 * - /platform/admin 与其子路径（如 /platform/admin/users）在 admin / adminM 之间按设备选择
 * 聚合路径由远端按「自身 base → 聚合前缀」动态计算路由 basename。
 */
export function resolveRemote(pathname: string, isMobile: boolean): RemoteApp {
  const path = stripTrailingSlash(pathname)

  for (const [app, base] of Object.entries(appBases) as [RemoteApp, string][]) {
    if (matchesBase(path, base)) {
      return app
    }
  }

  if (matchesBase(path, '/platform/admin')) {
    return isMobile ? 'adminM' : 'admin'
  }

  return isMobile ? 'm' : 'pc'
}

function matchesBase(path: string, base: string): boolean {
  return path === base || path.startsWith(`${base}/`)
}

function stripTrailingSlash(path: string): string {
  return path.replace(/\/+$/, '') || '/'
}
