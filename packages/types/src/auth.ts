/** 登录请求体 */
export interface AuthCredentials {
  email: string
  password: string
}

/** 注册请求体：用户名必填，头像可选（图片地址或 data URL） */
export interface RegisterCredentials extends AuthCredentials {
  username: string
  avatar?: string
}

/** 修改个人资料请求体：字段均可选，传空字符串可清空头像 */
export interface UpdateProfileParams {
  username?: string
  avatar?: string
}

/** 修改密码请求体 */
export interface UpdatePasswordParams {
  currentPassword: string
  newPassword: string
}

/** 用户角色：数字枚举，数据库与接口均使用数字值，前端通过 enum 比较 */
export enum UserRole {
  User = 1,
  SuperAdmin = 2,
}

export interface AuthUser {
  id: number
  email: string
  username: string
  avatar: string
  role: UserRole
  canCreateTeamWorkspace: boolean
  personalWorkspaceId: string
}

/** 登录或注册成功后返回的会话，前端保存 token 并随请求头回传 */
export interface AuthSession {
  token: string
  expiresAt: string
  user: AuthUser
}
