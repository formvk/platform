import { action, observable } from '@formvk/reactive'
import type { AdminSummary } from '@platform/types'

import { adminSummaryService } from '../services'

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
      this.data = await adminSummaryService.get()
    } catch (reason) {
      this.error = reason
    } finally {
      this.loading = false
    }
  }
}
