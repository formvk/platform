export interface NavItem {
  key: string
  title: string
  path: string
}

/** 配置后台全局管理菜单 */
export const navItems: NavItem[] = [
  { key: 'overview', title: '全局概览', path: '/global' },
  { key: 'users', title: '用户权限', path: '/global/users' },
]

/** 配置后台工作空间级菜单 */
export const workspaceNavItems: NavItem[] = [
  { key: 'overview', title: '空间概览', path: '/workspace' },
  { key: 'members', title: '成员管理', path: '/workspace/members' },
]
