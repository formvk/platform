import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common'

import { BridgeSqlDatabase, type BridgeResult } from './bridge-database'

/** 宿主页面与容器之间的数据库通道，只在浏览器内运行时使用 */
@Controller('internal/db')
export class BridgeController {
  constructor(private readonly database: BridgeSqlDatabase) {}

  /** 长轮询取一条待执行 SQL，空闲时最多挂起十几秒后返回 null */
  @Get('next')
  next() {
    return this.database.next().then(request => ({ request }))
  }

  @Post('results')
  @HttpCode(200)
  results(@Body() body: BridgeResult) {
    this.database.settle(body)
    return { ok: true }
  }
}
