import type { Ctor, Token } from './di'
import { ensureToken, registerClass, resolve, resolveClass } from './di'

/**
 * 标记可注入的类：不传 token 时自动生成，只有循环依赖需要跨模块引用时才传 Symbol。
 * 传了 Symbol 就直接用它作为容器里的键。
 */
export function Injectable(token?: Token) {
  return <T extends Ctor<unknown>>(target: T): T => {
    registerClass(token ?? ensureToken(target), target)
    return target
  }
}

/** 字段注入：可传 Symbol，也可直接传类（如 AdminService） */
export function Inject<T>(target: Token | Ctor<T>) {
  return (_value: undefined, _context: ClassFieldDecoratorContext): (() => T) => {
    return () => (typeof target === 'function' ? resolveClass(target) : resolve<T>(target))
  }
}
