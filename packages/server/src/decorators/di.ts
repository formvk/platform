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

/** 显式延迟解析的依赖引用：用来打破循环依赖，用法类似 Nest 的 forwardRef */
export interface ForwardRef<T> {
  readonly __forwardRef: true
  readonly target: () => Token | Ctor<T>
}

/** 包一层延迟引用：装饰器求值时不解引用，字段首次访问时才解析真实实例 */
export function forwardRef<T>(target: () => Token | Ctor<T>): ForwardRef<T> {
  return { __forwardRef: true, target }
}

/** 判断是否为 forwardRef 包装 */
export function isForwardRef<T>(value: Token | Ctor<T> | ForwardRef<T>): value is ForwardRef<T> {
  return typeof value === 'object' && value !== null && '__forwardRef' in value
}

const classes = new Map<Token, Ctor<unknown>>()

const tokens = new Map<Ctor<unknown>, Token>()

const instances = new Map<Token, unknown>()

/** 正在实例化的 token 栈，用来在字段注入形成环路时给出清晰的依赖链 */
const resolving: Token[] = []

/** @Inject 在类定义时登记的依赖目标 getter（兼容 forwardRef），供启动期校验 */
const requestedDependencies: Array<() => Token | Ctor<unknown>> = []

/** 登记 @Inject 引用的依赖：传函数避免 forwardRef 在类定义时提前解引用 */
export function trackDependency(target: () => Token | Ctor<unknown>): void {
  requestedDependencies.push(target)
}

/** 启动期校验：@Inject 引用的类必须标记 @Injectable，非类依赖必须已经注册 */
export function validateDependencies(): void {
  for (const getTarget of requestedDependencies) {
    const target = getTarget()

    if (typeof target === 'function') {
      if (!tokens.has(target)) {
        throw new Error(`[di] ${target.name} 被 @Inject 引用，但未标记 @Injectable`)
      }
      continue
    }

    if (!classes.has(target) && !instances.has(target)) {
      throw new Error(`[di] ${String(target)} 未注册，检查 @Module 的 values 或 @Injectable`)
    }
  }
}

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

  const start = resolving.indexOf(token)

  if (start >= 0) {
    const chain = [...resolving.slice(start), token].map(item => classes.get(item)?.name ?? String(item)).join(' → ')
    throw new Error(`[di] 检测到循环依赖：${chain}（确需环路时用 @Inject(forwardRef(() => Xxx)) 打破）`)
  }

  resolving.push(token)

  try {
    const instance = new target()
    instances.set(token, instance)
    return instance as T
  } finally {
    resolving.pop()
  }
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
