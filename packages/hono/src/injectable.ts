import type { Container, Ctor, ForwardRef, Token } from './di'
import {
  collectClassDependencies,
  currentContainer,
  ensureToken,
  isForwardRef,
  registerClass,
  resolve,
  resolveClass,
  trackDependency,
} from './di'

/**
 * 标记可注入的类：不传 token 时自动生成，只有循环依赖需要跨模块引用时才传 Symbol。
 * 传了 Symbol 就直接用它作为容器里的键。
 */
export function Injectable(token?: Token) {
  return <T extends Ctor<unknown>>(target: T, context?: ClassDecoratorContext): T => {
    registerClass(token ?? ensureToken(target), target)
    collectClassDependencies(target, context?.metadata)
    return target
  }
}

/** 字段注入：可传 Symbol，也可直接传类（如 AdminService）；环上某一方用 forwardRef 标记 */
export function Inject<T>(target: Token | Ctor<T> | ForwardRef<Token | Ctor<T>>) {
  return (_value: undefined, context: ClassFieldDecoratorContext): (() => T) => {
    // 类定义时把依赖写入类元数据（forwardRef 不解引用），启动期只校验模块图可达类的依赖
    trackDependency(context.metadata, () => (isForwardRef<Token | Ctor<T>>(target) ? target.target() : target))

    if (isForwardRef<Token | Ctor<T>>(target)) {
      // 字段首次访问可能发生在请求阶段，创建代理时就要捕获所属容器
      return () => createLazyProxy(target.target, currentContainer())
    }

    return () => (typeof target === 'function' ? resolveClass(target) : resolve<T>(target))
  }
}

/**
 * forwardRef 字段的值：首次访问属性时才解析真实实例，
 * 调用方法时绑定到真实实例，避免 this 指向代理导致私有字段或身份判断异常。
 * 代理目标用箭头函数，函数型依赖（如注入 () => string）也能通过 apply 调用。
 */
function createLazyProxy<T>(getTarget: () => Token | Ctor<T>, container: Container): T {
  let instance: T | undefined

  const load = () => {
    if (instance === undefined) {
      const target = getTarget()
      instance = typeof target === 'function' ? container.resolveClass(target) : container.resolve<T>(target)
    }

    return instance as unknown as object
  }

  const callable = (): unknown => undefined

  return new Proxy(callable, {
    get(_target, property) {
      const current = load()
      const value = Reflect.get(current, property, current)
      return typeof value === 'function' ? value.bind(current) : value
    },
    set(_target, property, value) {
      return Reflect.set(load(), property, value)
    },
    has(_target, property) {
      return Reflect.has(load(), property)
    },
    ownKeys() {
      return Reflect.ownKeys(load())
    },
    getOwnPropertyDescriptor(_target, property) {
      return Reflect.getOwnPropertyDescriptor(load(), property)
    },
    getPrototypeOf() {
      return Reflect.getPrototypeOf(load())
    },
    apply(_target, thisArg, args) {
      return Reflect.apply(load() as unknown as (...args: unknown[]) => unknown, thisArg, args)
    },
  }) as unknown as T
}
