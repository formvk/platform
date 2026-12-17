import { Module } from 'server/decorators'

import { AuthController } from './auth.controller'
import { AuthRepository } from './auth.repository'
import { AuthService } from './auth.service'

/** 登录注册模块：集中声明 provider 与 controller，路由由 @Controller / @Post 等装饰器声明 */
@Module({
  providers: [AuthRepository, AuthService],
  controllers: [AuthController],
})
export class AuthModule {}
