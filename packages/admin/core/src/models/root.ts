import { SummaryModel } from './summary'

/**
 * 配置后台的根模型：全局共享的模型都挂在它下面。
 * 由应用入口通过 `useRootCreator` 创建，再经 `RootProvider` 注入。
 */
export class RootModel {
  readonly summary = new SummaryModel()
}
