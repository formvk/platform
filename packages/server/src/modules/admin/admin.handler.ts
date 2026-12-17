import type { Handler } from 'hono'
import { ok } from 'server/shared/http'

import type { AdminService } from './admin.service'

/** HTTP 适配层：只做响应包装，业务逻辑都在 service */
export class AdminHandlers {
  private readonly service: AdminService

  constructor(service: AdminService) {
    this.service = service
  }

  /** 箭头函数字段：作为路由回调直接传入 Hono 时不会丢失 this */
  readonly stats: Handler = async context => context.json(ok(await this.service.getSummary()))
}
