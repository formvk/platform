import type { Context, MiddlewareHandler } from 'hono'
import type { ZodType } from 'zod'

import type { Ctor } from './di'
import { collectClassDependencies, ensureToken } from './di'
import { AppError } from './errors'
import type { MethodInput, RouteRecord } from './route-state'
import { controllerMiddlewares, controllers, methodInputs, methodMiddlewares, methodRoutes } from './route-state'

/** @Get() 表示控制器前缀本身；路径不带前导 /，传了也会被 joinPath 归一 */
function createRouteDecorator(method: RouteRecord['method']) {
  return (path = '') =>
    (value: Function, context: ClassMethodDecoratorContext): void => {
      // 同一方法写多个路由装饰器时后写的会覆盖前者，这里直接报错避免静默丢失路由
      if (methodRoutes.has(value)) {
        throw new Error(`[decorators] ${String(context.name)} 只能声明一个路由装饰器`)
      }

      methodRoutes.set(value, { method, path })
    }
}

export const Get = createRouteDecorator('GET')
export const Post = createRouteDecorator('POST')
export const Put = createRouteDecorator('PUT')
export const Patch = createRouteDecorator('PATCH')
export const Delete = createRouteDecorator('DELETE')

const INPUT_LABELS = { body: '@Body', form: '@Form', query: '@Query', param: '@Param' } as const

/** 入参装饰器：同一方法上每种入参只能声明一次，解析结果按书写顺序排在方法参数最前面 */
function createInputDecorator(source: MethodInput['source'], load: MethodInput['load']) {
  const label = INPUT_LABELS[source]

  return (value: Function, context: ClassMethodDecoratorContext): void => {
    const inputs = methodInputs.get(value) ?? []

    if (inputs.some(input => input.source === source)) {
      throw new Error(`[decorators] ${String(context.name)} 上 ${label} 只能使用一次`)
    }

    // 装饰器自下而上执行，unshift 让参数顺序与书写顺序一致
    inputs.unshift({ source, load })
    methodInputs.set(value, inputs)
  }
}

/** 校验请求体：解析结果作为方法第一个参数（与其他入参装饰器按书写顺序排列） */
export function Body<T>(schema: ZodType<T>) {
  return createInputDecorator('body', async context => validate(schema, await readJson(context)))
}

/**
 * 校验 multipart/form-data 表单：字段解析为普通对象，重复字段归并为数组，文件字段保留为 File。
 * 与 @Body 一样只能用于 POST / PUT / PATCH。
 */
export function Form<T>(schema: ZodType<T>) {
  return createInputDecorator('form', async context => validate(schema, await readForm(context)))
}

/** 校验查询参数：GET / DELETE 用它，query 值都是字符串，需要类型转换时在 schema 里用 z.coerce */
export function Query<T>(schema: ZodType<T>) {
  return createInputDecorator('query', async context => validate(schema, context.req.query()))
}

/**
 * 读取路由动态参数：不传 schema 时直接返回全部路径参数（Record<string, string>），
 * 传入 schema 时按 schema 校验；路径参数是字符串，需要数字等类型时在 schema 里用 z.coerce。
 */
export function Param<T>(schema: ZodType<T>): (value: Function, context: ClassMethodDecoratorContext) => void
export function Param(): (value: Function, context: ClassMethodDecoratorContext) => void
export function Param<T>(schema?: ZodType<T>) {
  return createInputDecorator('param', async context => {
    const params = context.req.param()
    return schema ? validate(schema, params) : params
  })
}

/** 声明控制器前缀，并把成员方法上的 @Get / @Post 等收集成路由表 */
export function Controller(prefix = '') {
  return <T extends Ctor<unknown>>(target: T, context?: ClassDecoratorContext): T => {
    // 控制器不需要 @Injectable，这里直接登记为可解析的单例
    ensureToken(target)
    collectClassDependencies(target, context?.metadata)
    const prototype = target.prototype as Record<string, unknown>
    const routes: RouteRecord[] = []

    for (const key of Object.getOwnPropertyNames(prototype)) {
      const handler = prototype[key]

      if (typeof handler !== 'function') {
        continue
      }

      const route = methodRoutes.get(handler)

      if (route) {
        routes.push({ ...route, key, handler })
      }
    }

    // 静态路径优先于参数路径，避免 @Get(':id') 抢掉 @Get('search') 这类同级静态路由
    routes.sort((a, b) => Number(a.path.includes(':')) - Number(b.path.includes(':')))

    controllers.set(target, { prefix, routes })
    return target
  }
}

/** 中间件：写在控制器上作用于所有路由，写在方法上只作用于该路由，均按传入顺序执行 */
export function Use(...middlewares: MiddlewareHandler[]) {
  return (target: Function, context: ClassDecoratorContext | ClassMethodDecoratorContext): void => {
    if (context.kind === 'class') {
      controllerMiddlewares.set(target as Ctor<unknown>, middlewares)
      return
    }

    // 装饰器自下而上执行，unshift 让执行顺序与书写顺序一致
    methodMiddlewares.set(target, [...middlewares, ...(methodMiddlewares.get(target) ?? [])])
  }
}

/** 请求体缺失或不是合法 JSON 时直接报中文错误；读取过程本身出错（如客户端中断）不伪装成 JSON 格式错误 */
async function readJson(context: Context): Promise<unknown> {
  try {
    return await context.req.json()
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new AppError('INVALID_INPUT', '请求体不是合法的 JSON')
    }

    throw error
  }
}

/** 读取 multipart/form-data：非表单内容类型或解析失败时给出统一中文错误 */
async function readForm(context: Context): Promise<Record<string, string | File | (string | File)[]>> {
  let form: globalThis.FormData

  try {
    form = await context.req.formData()
  } catch (error) {
    if (error instanceof TypeError || error instanceof SyntaxError) {
      throw new AppError('INVALID_INPUT', '请求体不是合法的表单数据')
    }

    throw error
  }

  const fields: Record<string, string | File | (string | File)[]> = {}

  for (const [key, value] of form.entries()) {
    const existing = fields[key]

    if (existing === undefined) {
      fields[key] = value
    } else if (Array.isArray(existing)) {
      existing.push(value)
    } else {
      fields[key] = [existing, value]
    }
  }

  return fields
}

/** 统一的校验出口：失败取第一条 issue 的 message，与其他业务错误走同一套错误映射 */
function validate<T>(schema: ZodType<T>, raw: unknown): T {
  const result = schema.safeParse(raw)

  if (!result.success) {
    throw new AppError('INVALID_INPUT', result.error.issues[0]?.message ?? '请求参数有误')
  }

  return result.data
}
