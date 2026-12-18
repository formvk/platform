import { AuthModel } from './auth'
import { SummaryModel } from './summary'
import { UsersModel } from './users'

/**
 * 配置后台根模型：登录态、全局概览与用户权限列表统一挂在这里。
 */
export class RootModel {
  readonly auth = new AuthModel()

  readonly summary = new SummaryModel()

  readonly users = new UsersModel()
}
