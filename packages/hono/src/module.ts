import type { Ctor, ModuleOptions } from './di'
import { isInjectable, isModuleDeclared, registerModule } from './di'
import { controllers } from './route-state'

/** 声明模块：集中登记 providers / controllers / values，并校验 imports 指向的模块已声明 */
export function Module(options: ModuleOptions) {
  return <T extends Ctor<unknown>>(target: T): T => {
    for (const imported of options.imports ?? []) {
      if (!isModuleDeclared(imported)) {
        throw new Error(`[di] ${imported.name} 必须先用 @Module 声明（检查 imports）`)
      }
    }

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

    registerModule(target, options)
    return target
  }
}
