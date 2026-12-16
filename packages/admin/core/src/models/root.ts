import { AdminSummaryModel } from './admin-summary'

/**
 * 配置后台的根模型：全局共享的模型都挂在它下面。
 * 由应用入口通过 `useAdminRootCreator` 创建，再经 `AdminRootProvider` 注入。
 */
export class AdminRootModel {
  readonly summary = new AdminSummaryModel()
}
