import type { Handler } from 'hono'
import { ok } from 'server/shared/http'

import type { HealthService } from './health.service'

/** HTTP 适配层：只做响应包装，业务逻辑都在 service */
export class HealthHandlers {
  private readonly service: HealthService

  constructor(service: HealthService) {
    this.service = service
  }

  /** 箭头函数字段：作为路由回调直接传入 Hono 时不会丢失 this */
  readonly hello: Handler = context => context.json(ok(this.service.getGreeting()))
}
