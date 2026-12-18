import { Body, Controller, Get, Inject, Patch, Post, Use, readBearerToken } from '@platform/hono'
import type { AppContext } from 'server/shared/context'

import type { LoginInput, RegisterInput, UpdatePasswordInput, UpdateProfileInput } from './auth.dto'
import { loginDto, registerDto, updatePasswordDto, updateProfileDto } from './auth.dto'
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
    return this.service.register(context.get('globalDb'), input)
  }

  @Post('login')
  @Body(loginDto)
  login(input: LoginInput, context: AppContext) {
    return this.service.login(context.get('globalDb'), input)
  }

  /** 当前用户由 authMiddleware 校验 token 后写入 context，这里直接读取 */
  @Get('me')
  @Use(authMiddleware)
  me(context: AppContext) {
    return context.get('user')
  }

  /** 修改当前用户资料（用户名 / 头像） */
  @Patch('profile')
  @Use(authMiddleware)
  @Body(updateProfileDto)
  updateProfile(input: UpdateProfileInput, context: AppContext) {
    return this.service.updateProfile(context.get('globalDb'), context.get('user').id, input)
  }

  /** 修改当前用户密码 */
  @Patch('password')
  @Use(authMiddleware)
  @Body(updatePasswordDto)
  changePassword(input: UpdatePasswordInput, context: AppContext) {
    return this.service.changePassword(context.get('globalDb'), context.get('user').id, input)
  }

  @Post('logout')
  async logout(context: AppContext) {
    await this.service.logout(context.get('globalDb'), readBearerToken(context.req.header('authorization')))
    return { ok: true }
  }
}
