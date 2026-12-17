/** 依赖 token：非类依赖用 Symbol，类依赖直接用类本身 */
export type Token = symbol

/** 可实例化的类 */
export type Ctor<T> = new () => T

export interface ValueProvider {
  token: Token | Ctor<unknown>
  value: unknown
}

export interface ModuleOptions {
  /** 显式引入的子模块：只为保证其文件被执行（模块装饰器在 import 时生效） */
  imports?: Ctor<unknown>[]
  /** 模块内可注入的类，需先用 @Injectable 标记 */
  providers?: Ctor<unknown>[]
  /** HTTP 适配层，用 @Controller 声明即可，不需要 @Injectable */
  controllers?: Ctor<unknown>[]
  /** 非类依赖（时钟、token 生成器等） */
  values?: ValueProvider[]
}

const classes = new Map<Token, Ctor<unknown>>()

const tokens = new Map<Ctor<unknown>, Token>()

const instances = new Map<Token, unknown>()

/** 取单例：未注册时立刻报错，避免运行到一半才发现漏了 @Injectable */
export function resolve<T>(token: Token): T {
  const cached = instances.get(token)

  if (cached) {
    return cached as T
  }

  const target = classes.get(token)

  if (!target) {
    throw new Error(`[di] ${String(token)} 未注册，检查 @Injectable 与模块声明`)
  }

  const instance = new target()
  instances.set(token, instance)
  return instance as T
}

/** 按类取单例：类未标记 @Injectable 时自动登记（controller 依赖这条路径） */
export function resolveClass<T>(target: Ctor<T>): T {
  return resolve<T>(ensureToken(target))
}

/** 注册值依赖：模块里的 values 会调用它，也可在测试里覆盖实例 */
export function provide<T>(target: Token | Ctor<T>, value: T): void {
  instances.set(typeof target === 'function' ? ensureToken(target) : target, value)
}

/** 给类分配 token（已分配则复用），同一类始终拿到同一个 token */
export function ensureToken(target: Ctor<unknown>): Token {
  const existing = tokens.get(target)

  if (existing) {
    return existing
  }

  const token = Symbol(target.name)
  registerClass(token, target)
  return token
}

/** 登记 token 与类的映射，@Injectable 传 Symbol 与自动生成都走这里 */
export function registerClass(token: Token, target: Ctor<unknown>): void {
  classes.set(token, target)
  tokens.set(target, token)
}

/** 类是否已登记（@Injectable 或 @Controller 标记过） */
export function isInjectable(target: Ctor<unknown>): boolean {
  return tokens.has(target)
}
