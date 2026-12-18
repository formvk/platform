/** 依赖 token：非类依赖用 Symbol，类依赖直接用类本身 */
export type Token = symbol

/** 可实例化的类 */
export type Ctor<T> = new () => T

export interface ValueProvider {
  token: Token | Ctor<unknown>
  value: unknown
}

export interface ModuleOptions {
  /**
   * 显式引入的子模块，必须先用 @Module 声明（校验模块图是否漏引）。
   * 模块间循环引用可用 forwardRef(() => XxxModule) 延迟到模块图收集阶段解析校验。
   */
  imports?: ModuleImport[]
  /** 模块内可注入的类，需先用 @Injectable 标记，也是启动预热的范围 */
  providers?: Ctor<unknown>[]
  /** HTTP 适配层，用 @Controller 声明即可，不需要 @Injectable */
  controllers?: Ctor<unknown>[]
  /** 非类依赖（时钟、token 生成器等） */
  values?: ValueProvider[]
}

/** 生命周期钩子：所有 provider / controller 实例化完成后同步调用 */
export interface OnModuleInit {
  onModuleInit(): void
}

/** 生命周期钩子：容器销毁时按创建逆序同步调用 */
export interface OnModuleDestroy {
  onModuleDestroy(): void
}

/** 从根模块沿 imports 递归收集到的可达模块内容 */
export interface ModuleGraph {
  providers: Set<Ctor<unknown>>
  controllers: Set<Ctor<unknown>>
  values: ValueProvider[]
}

/** 显式延迟解析的引用：用来打破循环依赖（@Inject 字段或 @Module imports），用法类似 Nest 的 forwardRef */
export interface ForwardRef<T> {
  readonly __forwardRef: true
  readonly target: () => T
}

/** 延迟引用的模块项（普通模块类或 forwardRef(() => XxxModule)） */
export type ModuleImport = Ctor<unknown> | ForwardRef<Ctor<unknown>>

/** 包一层延迟引用：装饰器求值时不解引用，字段首次访问或收集模块图时才求值 */
export function forwardRef<T>(target: () => T): ForwardRef<T> {
  return { __forwardRef: true, target }
}

/** 判断是否为 forwardRef 包装 */
export function isForwardRef<T = unknown>(value: unknown): value is ForwardRef<T> {
  return typeof value === 'object' && value !== null && '__forwardRef' in value
}

/**
 * token → 类（@Injectable(Symbol) / @Controller / ensureToken 登记）。
 * 普通 Symbol 用 WeakMap（随类/符号回收），Symbol.for 注册的全局 symbol 不能作为弱键，单独落 Map。
 */
const weakClasses = new WeakMap<Token, Ctor<unknown>>()
const registeredClasses = new Map<Token, Ctor<unknown>>()

/** 类 → token：弱引用键，动态生成的类不会被定义表长期持有 */
const tokens = new WeakMap<Ctor<unknown>, Token>()

/** 显式标记 @Injectable 的类：@Inject 引用类、@Module 声明 providers 时以此校验 */
const injectableClasses = new WeakSet<Ctor<unknown>>()

/** 已通过 @Module 声明的模块：类 → 声明的 options（弱引用键，随类回收） */
const moduleDeclarations = new WeakMap<Ctor<unknown>, ModuleOptions>()

type DependencyRef = () => Token | Ctor<unknown>

/** 字段装饰器写入的类依赖元数据，由 @Injectable / @Controller 在类装饰器阶段归档 */
interface DependencyMetadata {
  dependencies?: DependencyRef[]
}

/** 每个类通过 @Inject 声明的依赖（不含父类），启动期只校验模块图可达的类 */
const classDependencies = new WeakMap<Ctor<unknown>, DependencyRef[]>()

function setTokenClass(token: Token, target: Ctor<unknown>): void {
  if (Symbol.keyFor(token) === undefined) {
    weakClasses.set(token, target)
    return
  }

  registeredClasses.set(token, target)
}

function getTokenClass(token: Token): Ctor<unknown> | undefined {
  return weakClasses.get(token) ?? registeredClasses.get(token)
}

function hasTokenClass(token: Token): boolean {
  return weakClasses.has(token) || registeredClasses.has(token)
}

function normalizeKey(target: Token | Ctor<unknown>): Token {
  return typeof target === 'function' ? ensureToken(target) : target
}

/** 登记 @Inject 引用的依赖到类元数据：传函数避免 forwardRef 在类定义时提前解引用 */
export function trackDependency(metadata: DecoratorMetadataObject | undefined, target: DependencyRef): void {
  if (!metadata) {
    return
  }

  const record = metadata as DependencyMetadata
  ;(record.dependencies ??= []).push(target)
}

/** 类装饰器阶段把字段装饰器写入的依赖归档到类上，未挂载类的元数据也能随类一起回收 */
export function collectClassDependencies(target: Ctor<unknown>, metadata: DecoratorMetadataObject | undefined): void {
  const dependencies = (metadata as DependencyMetadata | undefined)?.dependencies

  if (dependencies?.length) {
    classDependencies.set(target, [...dependencies])
  }
}

/** 取类自身及父类通过 @Inject 声明的依赖，仅用于当前模块图可达类的启动校验 */
function getClassDependencies(target: Ctor<unknown>): DependencyRef[] {
  const dependencies: DependencyRef[] = []
  let current: unknown = target

  while (typeof current === 'function' && current !== Function.prototype) {
    dependencies.push(...(classDependencies.get(current as Ctor<unknown>) ?? []))
    current = Object.getPrototypeOf(current)
  }

  return dependencies
}

/** 登记 @Module 声明，供 imports 校验与模块图收集使用 */
export function registerModule(target: Ctor<unknown>, options: ModuleOptions): void {
  moduleDeclarations.set(target, options)
}

/** 类是否已用 @Module 声明 */
export function isModuleDeclared(target: Ctor<unknown>): boolean {
  return moduleDeclarations.has(target)
}

/** 从根模块沿 imports 递归收集可达的 providers / controllers / values，imports 里的模块才会生效 */
export function collectModuleGraph(root: Ctor<unknown>): ModuleGraph {
  const visited = new Set<Ctor<unknown>>()
  const providers = new Set<Ctor<unknown>>()
  const controllers = new Set<Ctor<unknown>>()
  const values: ValueProvider[] = []

  const visit = (moduleClass: Ctor<unknown>): void => {
    if (visited.has(moduleClass)) {
      return
    }

    const options = moduleDeclarations.get(moduleClass)

    if (!options) {
      throw new Error(`[di] ${moduleClass.name} 未用 @Module 声明（检查模块图 imports）`)
    }

    visited.add(moduleClass)

    for (const imported of options.imports ?? []) {
      const target = isForwardRef<Ctor<unknown>>(imported) ? imported.target() : imported

      if (typeof target !== 'function') {
        throw new Error('[di] imports 中存在不是模块类的值（检查模块图 imports）')
      }

      visit(target)
    }

    for (const provider of options.providers ?? []) {
      providers.add(provider)
    }

    for (const controller of options.controllers ?? []) {
      controllers.add(controller)
    }

    values.push(...(options.values ?? []))
  }

  visit(root)
  return { providers, controllers, values }
}

/** DI 容器：单例与解析栈按容器隔离，类 / token 定义表进程级共享 */
export class Container {
  private readonly instances = new Map<Token, unknown>()

  /** 正在实例化的 token 栈，用来在字段注入形成环路时给出清晰的依赖链 */
  private readonly resolving: Token[] = []

  /** 由容器实例化的对象（按创建顺序），用于生命周期钩子 */
  private readonly created: object[] = []

  /** 已执行过 onModuleInit 的实例，保证 init 幂等 */
  private readonly initialized = new Set<object>()

  /** 挂载模块图后只允许解析图内声明过的 token；null 表示未限制（单元测试或独立使用容器） */
  private allowedTokens: Set<Token> | null = null

  /** 取单例：未注册时立刻报错，避免运行到一半才发现漏了 @Injectable */
  resolve<T>(token: Token): T {
    if (this.allowedTokens && !this.allowedTokens.has(token)) {
      throw new Error(`[di] ${getTokenClass(token)?.name ?? String(token)} 未在当前模块图中声明`)
    }

    // 用 has 判断而不是 if (value)，避免 value 为 0 / '' / false 的 value 依赖被当成未命中
    if (this.instances.has(token)) {
      return this.instances.get(token) as T
    }

    const target = getTokenClass(token)

    if (!target) {
      throw new Error(`[di] ${String(token)} 未注册，检查 @Injectable 与模块声明`)
    }

    const start = this.resolving.indexOf(token)

    if (start >= 0) {
      const chain = [...this.resolving.slice(start), token]
        .map(item => getTokenClass(item)?.name ?? String(item))
        .join(' → ')
      throw new Error(`[di] 检测到循环依赖：${chain}（确需环路时用 @Inject(forwardRef(() => Xxx)) 打破）`)
    }

    this.resolving.push(token)

    try {
      // 构造期字段注入会调用模块级 resolve / resolveClass，通过 runInContainer 绑定到当前容器
      const instance = runInContainer(this, () => new target())
      this.instances.set(token, instance)
      this.created.push(instance as object)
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
    const key = normalizeKey(target)
    this.instances.set(key, value)
    this.allowedTokens?.add(key)
  }

  /** 写入模块图收集到的 values：不覆盖容器里已有的 provide 覆盖 */
  applyValues(values: ValueProvider[]): void {
    for (const { token, value } of values) {
      const key = normalizeKey(token)

      if (!this.instances.has(key)) {
        this.instances.set(key, value)
      }
    }
  }

  /**
   * 把容器限定在当前模块图内：挂载后请求期只能解析图内 providers / controllers / values
   * 及其 @Inject 依赖链，防止 resolveClass 绕过 @Module 声明偷偷实例化未声明类。
   */
  restrictToModuleGraph(graph: ModuleGraph): void {
    const allowed = new Set<Token>()
    const visitedClasses = new Set<Ctor<unknown>>()

    const visitClass = (target: Ctor<unknown>): void => {
      if (visitedClasses.has(target)) {
        return
      }

      visitedClasses.add(target)
      allowed.add(ensureToken(target))

      for (const getTarget of getClassDependencies(target)) {
        const dependency = getTarget()
        const key = normalizeKey(dependency)

        allowed.add(key)

        if (typeof dependency === 'function') {
          visitClass(dependency)
          continue
        }

        const dependencyClass = getTokenClass(key)

        if (dependencyClass) {
          visitClass(dependencyClass)
        }
      }
    }

    for (const provider of graph.providers) {
      visitClass(provider)
    }

    for (const controller of graph.controllers) {
      visitClass(controller)
    }

    for (const { token } of graph.values) {
      allowed.add(normalizeKey(token))
    }

    this.allowedTokens = allowed
  }

  /** token 在当前容器里是否可解析（已提供实例或 @Injectable(Symbol) / @Controller 登记过） */
  has(token: Token): boolean {
    return this.instances.has(token) || hasTokenClass(token)
  }

  /** 调用容器实例化对象的 onModuleInit 钩子（幂等）；应在所有依赖实例化完成后执行 */
  init(): void {
    for (const instance of this.created) {
      if (this.initialized.has(instance)) {
        continue
      }

      if (hasHook(instance, 'onModuleInit')) {
        instance.onModuleInit()
      }

      this.initialized.add(instance)
    }
  }

  /** 按创建逆序调用 onModuleDestroy 钩子并清空缓存；单个钩子抛错不阻断剩余清理，清理完再抛出 */
  destroy(): void {
    const errors: unknown[] = []

    try {
      for (const instance of [...this.created].reverse()) {
        try {
          if (hasHook(instance, 'onModuleDestroy')) {
            instance.onModuleDestroy()
          }
        } catch (error) {
          errors.push(error)
        }
      }
    } finally {
      this.created.length = 0
      this.initialized.clear()
      this.instances.clear()
    }

    if (errors.length === 1) {
      throw errors[0]
    }

    if (errors.length > 1) {
      throw new AggregateError(errors, '[di] 销毁模块时发生多个错误')
    }
  }
}

function hasHook<K extends 'onModuleInit' | 'onModuleDestroy'>(
  instance: object,
  name: K
): instance is Record<K, () => void> {
  return typeof (instance as Record<string, unknown>)[name] === 'function'
}

const defaultContainer = new Container()

let activeContainer: Container = defaultContainer

/** 当前正在解析依赖的容器：仅在 Container.resolve 构造实例期间临时绑定，其余时间指向默认容器 */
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

/**
 * 按 token 取当前容器的单例：未注册时直接报错。
 * 仅用于同步的构造期或默认容器；请求中间件/控制器跨 await 后请用 resolveFromContext(context, token)
 */
export function resolve<T>(token: Token): T {
  return activeContainer.resolve<T>(token)
}

/**
 * 按类取当前容器的单例：类未标记 @Injectable 时自动登记。
 * 仅用于同步的构造期或默认容器；请求中间件/控制器跨 await 后请用 resolveFromContext(context, target)
 */
export function resolveClass<T>(target: Ctor<T>): T {
  return activeContainer.resolveClass(target)
}

/** 注册默认容器的值依赖：测试覆盖实例用 */
export function provide<T>(target: Token | Ctor<T>, value: T): void {
  defaultContainer.provide(target, value)
}

/** 给类分配 token（已分配则复用），同一类始终拿到同一个 token；不视为 @Injectable 声明 */
export function ensureToken(target: Ctor<unknown>): Token {
  const existing = tokens.get(target)

  if (existing) {
    return existing
  }

  const token = Symbol(target.name)
  tokens.set(target, token)
  setTokenClass(token, target)
  return token
}

/** 登记 token 与类的映射并标记为 @Injectable 声明，@Injectable 与测试里手动注册都走这里 */
export function registerClass(token: Token, target: Ctor<unknown>): void {
  setTokenClass(token, target)
  tokens.set(target, token)
  injectableClasses.add(target)
}

/** 类是否已被 @Injectable 显式标记（provide / resolveClass 不会让它变成可注入声明） */
export function isInjectable(target: Ctor<unknown>): boolean {
  return injectableClasses.has(target)
}

/**
 * 启动期校验：只检查当前模块图可达的 provider / controller 通过 @Inject 声明的依赖，
 * 其他模块图或未挂载类的元数据不会影响本次挂载。
 * 类依赖必须标记 @Injectable 且在模块图 providers 中，非类依赖必须已在容器注册。
 */
export function validateDependencies(container: Container, graph: ModuleGraph): void {
  const targets = new Set<Ctor<unknown>>([...graph.providers, ...graph.controllers])

  for (const target of targets) {
    for (const getTarget of getClassDependencies(target)) {
      const dependency = getTarget()

      if (typeof dependency === 'function') {
        if (!isInjectable(dependency)) {
          throw new Error(`[di] ${dependency.name} 被 @Inject 引用，但未标记 @Injectable`)
        }

        if (!graph.providers.has(dependency)) {
          throw new Error(`[di] ${dependency.name} 被 @Inject 引用，但未在模块图的 providers 中声明`)
        }

        continue
      }

      if (!container.has(dependency)) {
        throw new Error(`[di] ${String(dependency)} 未注册，检查 @Module 的 values 或 @Injectable`)
      }
    }
  }
}
