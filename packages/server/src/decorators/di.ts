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

/** token → 类（@Injectable(Symbol) 与 @Controller 登记），进程级定义表 */
const classes = new Map<Token, Ctor<unknown>>()

/** 类 → token，进程级定义表 */
const tokens = new Map<Ctor<unknown>, Token>()

/** @Module.values 注册的进程级值：所有容器共享，可被某个容器上的 provide 覆盖 */
const definitionValues = new Map<Token, unknown>()

/** @Inject 在类定义时登记的依赖目标 getter（兼容 forwardRef），供启动期校验 */
const requestedDependencies: Array<() => Token | Ctor<unknown>> = []

function normalizeKey(target: Token | Ctor<unknown>): Token {
  return typeof target === 'function' ? ensureToken(target) : target
}

/** 登记 @Inject 引用的依赖：传函数避免 forwardRef 在类定义时提前解引用 */
export function trackDependency(target: () => Token | Ctor<unknown>): void {
  requestedDependencies.push(target)
}

/** 注册 @Module.values 的进程级值，每个容器均可解析，可被容器上的 provide 覆盖 */
export function registerValue<T>(target: Token | Ctor<T>, value: T): void {
  definitionValues.set(normalizeKey(target), value)
}

/** DI 容器：单例与解析栈按容器隔离，类 / token 定义表进程级共享 */
export class Container {
  private readonly instances = new Map<Token, unknown>()

  /** 正在实例化的 token 栈，用来在字段注入形成环路时给出清晰的依赖链 */
  private readonly resolving: Token[] = []

  /** 取单例：未注册时立刻报错，避免运行到一半才发现漏了 @Injectable */
  resolve<T>(token: Token): T {
    // 用 has 判断而不是 if (value)，避免 value 为 0 / '' / false 的 value 依赖被当成未命中
    if (this.instances.has(token)) {
      return this.instances.get(token) as T
    }

    if (definitionValues.has(token)) {
      const value = definitionValues.get(token) as T
      this.instances.set(token, value)
      return value
    }

    const target = classes.get(token)

    if (!target) {
      throw new Error(`[di] ${String(token)} 未注册，检查 @Injectable 与模块声明`)
    }

    const start = this.resolving.indexOf(token)

    if (start >= 0) {
      const chain = [...this.resolving.slice(start), token]
        .map(item => classes.get(item)?.name ?? String(item))
        .join(' → ')
      throw new Error(`[di] 检测到循环依赖：${chain}（确需环路时用 @Inject(forwardRef(() => Xxx)) 打破）`)
    }

    this.resolving.push(token)

    try {
      // 构造期字段注入会调用模块级 resolve / resolveClass，通过 runInContainer 绑定到当前容器
      const instance = runInContainer(this, () => new target())
      this.instances.set(token, instance)
      return instance as T
    } finally {
      this.resolving.pop()
    }
  }

  /** 按类取单例：类未标记 @Injectable 时自动登记（controller 依赖这条路径） */
  resolveClass<T>(target: Ctor<T>): T {
    return this.resolve<T>(ensureToken(target))
  }

  /** 在容器里注册 / 覆盖值依赖，只影响当前容器 */
  provide<T>(target: Token | Ctor<T>, value: T): void {
    this.instances.set(normalizeKey(target), value)
  }

  /** token 在当前容器里是否可解析（已提供实例、注册值，或 @Injectable(Symbol) / @Controller 登记过） */
  has(token: Token): boolean {
    return this.instances.has(token) || definitionValues.has(token) || classes.has(token)
  }
}

const defaultContainer = new Container()

let activeContainer: Container = defaultContainer

/** 当前正在解析依赖的容器：构造期与路由中间件同步执行期间指向所属容器 */
export function currentContainer(): Container {
  return activeContainer
}

/** 在指定容器上下文中同步执行回调，退出时恢复原容器 */
export function runInContainer<T>(container: Container, task: () => T): T {
  const previous = activeContainer
  activeContainer = container
  try {
    return task()
  } finally {
    activeContainer = previous
  }
}

/** 按 token 取当前容器的单例：未注册时直接报错 */
export function resolve<T>(token: Token): T {
  return activeContainer.resolve<T>(token)
}

/** 按类取当前容器的单例：类未标记 @Injectable 时自动登记 */
export function resolveClass<T>(target: Ctor<T>): T {
  return activeContainer.resolveClass(target)
}

/** 注册默认容器的值依赖：测试覆盖实例用；模块级 values 走 registerValue */
export function provide<T>(target: Token | Ctor<T>, value: T): void {
  defaultContainer.provide(target, value)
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

/** 启动期校验：@Inject 引用的类必须标记 @Injectable，非类依赖必须已经注册（定义或容器提供） */
export function validateDependencies(container: Container = defaultContainer): void {
  for (const getTarget of requestedDependencies) {
    const target = getTarget()

    if (typeof target === 'function') {
      if (!tokens.has(target)) {
        throw new Error(`[di] ${target.name} 被 @Inject 引用，但未标记 @Injectable`)
      }
      continue
    }

    if (!container.has(target)) {
      throw new Error(`[di] ${String(target)} 未注册，检查 @Module 的 values 或 @Injectable`)
    }
  }
}
