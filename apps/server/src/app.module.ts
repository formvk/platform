import { Module } from '@nestjs/common'

import { AdminModule } from './admin/admin.module'
import { AppController } from './app.controller'
import { AuthModule } from './auth/auth.module'

@Module({
  imports: [AdminModule, AuthModule],
  controllers: [AppController],
})
export class AppModule {}
