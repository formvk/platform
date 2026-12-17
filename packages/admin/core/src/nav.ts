export interface NavItem {
  key: string
  title: string
  path: string
}

export const navItems: NavItem[] = [
  { key: 'overview', title: '概览', path: '/' },
  { key: 'forms', title: '表单管理', path: '/forms' },
  { key: 'submissions', title: '提交数据', path: '/submissions' },
  { key: 'settings', title: '系统设置', path: '/settings' },
]
