import { action, observable } from '@formvk/reactive'
import { getAPIBase, requestJSON } from '@platform/shared'
import type { AdminSummary } from '@platform/types'

/** 配置后台概览的业务模型，数据、加载态与错误都在模型里统一维护 */
export class AdminSummaryModel {
  @observable accessor data: AdminSummary | undefined

  @observable accessor loading = false

  @observable accessor error: unknown

  @action async load(): Promise<void> {
    if (this.loading) {
      return
    }

    this.loading = true
    this.error = undefined

    try {
      this.data = await requestJSON<AdminSummary>(`${getAPIBase()}/admin/stats`)
    } catch (reason) {
      this.error = reason
    } finally {
      this.loading = false
    }
  }
}
