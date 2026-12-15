import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Post,
  UnauthorizedException,
} from '@nestjs/common'
import { AuthError, readBearerToken, readCredentials } from '@platform/server'

import { AUTH_USECASES, type AuthUsecases } from './auth.tokens'

@Controller('auth')
export class AuthController {
  constructor(@Inject(AUTH_USECASES) private readonly usecases: AuthUsecases) {}

  @Post('register')
  @HttpCode(201)
  register(@Body() body: unknown) {
    return this.execute(() => this.usecases.register(readCredentials(body)))
  }

  @Post('login')
  @HttpCode(200)
  login(@Body() body: unknown) {
    return this.execute(() => this.usecases.login(readCredentials(body)))
  }

  @Get('me')
  me(@Headers('authorization') authorization?: string) {
    return this.execute(() => this.usecases.getCurrentUser(readBearerToken(authorization)))
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@Headers('authorization') authorization?: string) {
    await this.usecases.logout(readBearerToken(authorization))
    return { ok: true }
  }

  private async execute<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work()
    } catch (error) {
      throw toHttpException(error)
    }
  }
}

/** usecase 不依赖 Nest，登录注册错误在这里映射成对应的 HTTP 异常 */
function toHttpException(error: unknown): unknown {
  if (!(error instanceof AuthError)) {
    return error
  }

  switch (error.code) {
    case 'EMAIL_TAKEN':
      return new ConflictException(error.message)
    case 'INVALID_CREDENTIALS':
    case 'UNAUTHORIZED':
      return new UnauthorizedException(error.message)
    case 'INVALID_INPUT':
      return new BadRequestException(error.message)
  }
}
