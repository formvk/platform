import type { Context, Handler } from 'hono'
import type { AuthEnv } from 'server/middleware/auth'
import { AppError } from 'server/shared/errors'
import { ok, readBearerToken } from 'server/shared/http'

import { loginDto, registerDto } from './auth.dto'
import type { AuthService } from './auth.service'

export interface AuthHandlers {
  register: Handler
  login: Handler
  me: Handler<AuthEnv>
  logout: Handler
}

/** HTTP 适配层：只做请求解析与响应包装，业务判断都在 service */
export function createAuthHandlers(service: AuthService): AuthHandlers {
  return {
    register: async context => {
      const result = registerDto.safeParse(await readBody(context))

      if (!result.success) {
        throw new AppError('INVALID_INPUT', readIssueMessage(result.error.issues))
      }

      return context.json(ok(await service.register(result.data)), 201)
    },

    login: async context => {
      const result = loginDto.safeParse(await readBody(context))

      if (!result.success) {
        throw new AppError('INVALID_INPUT', readIssueMessage(result.error.issues))
      }

      return context.json(ok(await service.login(result.data)))
    },

    me: context => context.json(ok(context.get('user'))),

    logout: async context => {
      await service.logout(readBearerToken(context.req.header('authorization')))
      return context.json(ok({ ok: true }))
    },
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
