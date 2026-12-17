import { Body, Controller, Get, Inject, Post, Use, readBearerToken } from '@platform/hono'
import type { AppContext } from 'server/shared/context'

import type { LoginInput, RegisterInput } from './auth.dto'
import { loginDto, registerDto } from './auth.dto'
import { authMiddleware } from './auth.middleware'
import { AuthService } from './auth.service'

/** HTTP 适配层：入参由 @Body 校验，方法只返回业务数据，信封由挂载层统一包装 */
@Controller('auth')
export class AuthController {
  @Inject(AuthService)
  private readonly service!: AuthService

  @Post('register')
  @Body(registerDto)
  register(input: RegisterInput, context: AppContext) {
    context.status(201)
    return this.service.register(context.get('db'), input, context.get('dataSourceId'))
  }

  @Post('login')
  @Body(loginDto)
  login(input: LoginInput, context: AppContext) {
    return this.service.login(context.get('db'), input, context.get('dataSourceId'))
  }

  /** 当前用户由 authMiddleware 校验 token 后写入 context，这里直接读取 */
  @Get('me')
  @Use(authMiddleware)
  me(context: AppContext) {
    return context.get('user')
  }

  @Post('logout')
  async logout(context: AppContext) {
    await this.service.logout(context.get('db'), readBearerToken(context.req.header('authorization')))
    return { ok: true }
  }
}
