import type { Ctor, ModuleOptions } from './di'
import { isForwardRef, isInjectable, isModuleDeclared, registerModule } from './di'
import { controllers } from './route-state'

/**
 * 声明模块：集中登记 providers / controllers / values。
 * 普通 imports 在声明时校验已用 @Module 声明；forwardRef 延迟到模块图收集时解析校验，用于模块间循环引用。
 */
export function Module(options: ModuleOptions) {
  return <T extends Ctor<unknown>>(target: T): T => {
    for (const imported of options.imports ?? []) {
      // forwardRef(() => XxxModule) 在循环依赖里引用的模块可能尚未完成声明，留到 collectModuleGraph 校验
      if (isForwardRef(imported)) {
        continue
      }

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
