import type { Context, Handler } from 'hono'
import type { AuthEnv } from 'server/middleware/auth'
import { AppError } from 'server/shared/errors'
import { ok, readBearerToken } from 'server/shared/http'

import { loginDto, registerDto } from './auth.dto'
import type { AuthService } from './auth.service'

/** HTTP 适配层：只做请求解析与响应包装，业务判断都在 service */
export class AuthHandlers {
  private readonly service: AuthService

  constructor(service: AuthService) {
    this.service = service
  }

  /** 箭头函数字段：作为路由回调直接传入 Hono 时不会丢失 this */
  readonly register: Handler = async context => {
    const result = registerDto.safeParse(await readBody(context))

    if (!result.success) {
      throw new AppError('INVALID_INPUT', readIssueMessage(result.error.issues))
    }

    return context.json(ok(await this.service.register(result.data)), 201)
  }

  readonly login: Handler = async context => {
    const result = loginDto.safeParse(await readBody(context))

    if (!result.success) {
      throw new AppError('INVALID_INPUT', readIssueMessage(result.error.issues))
    }

    return context.json(ok(await this.service.login(result.data)))
  }

  readonly me: Handler<AuthEnv> = context => context.json(ok(context.get('user')))

  readonly logout: Handler = async context => {
    await this.service.logout(readBearerToken(context.req.header('authorization')))
    return context.json(ok({ ok: true }))
  }
}

/** 请求体缺失或不是 JSON 时返回 undefined，交给 dto 归一 */
async function readBody(context: Context): Promise<unknown> {
  try {
    return await context.req.json()
  } catch {
    return undefined
  }
}

function readIssueMessage(issues: readonly { message: string }[]): string {
  return issues[0]?.message ?? '请求参数有误'
}
