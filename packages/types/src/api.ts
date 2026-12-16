export interface Greeting {
  message: string
  time: string
}

export interface AdminSummary {
  users: number
  forms: number
  submissions: number
}

/**
 * 后端统一响应信封：成功与失败都返回同一个结构。
 * 成功时 code 为 0；失败时为非 0（当前复用 HTTP 状态码），data 默认为 null，也可携带错误详情。
 */
export interface ApiResponse<T> {
  code: number
  message: string
  data: T
}
