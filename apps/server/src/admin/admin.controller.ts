import { Controller, Get, Inject } from '@nestjs/common'

import { GET_ADMIN_SUMMARY, type GetAdminSummary } from './admin.tokens'

@Controller('admin')
export class AdminController {
  constructor(@Inject(GET_ADMIN_SUMMARY) private readonly getAdminSummary: GetAdminSummary) {}

  @Get('stats')
  getStats() {
    return this.getAdminSummary()
  }
}
