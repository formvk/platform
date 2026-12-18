import { AuthModel } from './auth'
import { WorkspaceModel } from './workspace'

/**
 * 全局根模型：跨页面共享、只需一份的模型都挂在它下面。
 * 由应用入口通过 `useRootCreator` 创建，再经 `RootProvider` 注入。
 */
export class RootModel {
  readonly auth = new AuthModel()

  readonly workspace = new WorkspaceModel()
}
