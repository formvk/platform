import type { Ctor, ModuleOptions } from './di'
import { isInjectable, registerValue } from './di'
import { controllers } from './route-state'

/** 声明模块：集中登记 providers / controllers，并注册值依赖 */
export function Module(options: ModuleOptions) {
  return <T extends Ctor<unknown>>(target: T): T => {
    for (const provider of options.providers ?? []) {
      if (!isInjectable(provider)) {
        throw new Error(`[di] ${provider.name} 未标记 @Injectable`)
      }
    }

    for (const controller of options.controllers ?? []) {
      if (!controllers.has(controller)) {
        throw new Error(`[di] ${controller.name} 未标记 @Controller`)
      }
    }

    for (const value of options.values ?? []) {
      registerValue(value.token, value.value)
    }

    return target
  }
}
