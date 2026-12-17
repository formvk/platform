import type { Ctor, ModuleOptions } from './di'
import { isInjectable, provide } from './di'

/** 声明模块：集中登记 providers / controllers，并注册值依赖 */
export function Module(options: ModuleOptions) {
  return <T extends Ctor<unknown>>(target: T): T => {
    for (const provider of options.providers ?? []) {
      if (!isInjectable(provider)) {
        throw new Error(`[di] ${provider.name} 未标记 @Injectable`)
      }
    }

    for (const value of options.values ?? []) {
      provide(value.token, value.value)
    }

    return target
  }
}
