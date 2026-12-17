import { ensureToken, isInjectable, provide, registerClass, resolve, resolveClass } from '..'

class Store {
  readonly value: string = 'real'
}

class OverrideStore extends Store {
  override readonly value: string = 'override'
}

test('resolveClass 自动分配 token 并缓存单例', () => {
  const first = resolveClass(Store)

  expect(first).toBeInstanceOf(Store)
  expect(resolveClass(Store)).toBe(first)
  // ensureToken / resolveClass 只分配 token，不代表 @Injectable 声明
  expect(isInjectable(Store)).toBe(false)
  expect(ensureToken(Store)).toBe(ensureToken(Store))
})

test('provide 可覆盖类依赖，后续取到的就是覆盖后的实例', () => {
  const override = new OverrideStore()
  provide(Store, override)

  expect(resolveClass(Store)).toBe(override)
})

test('provide 可覆盖 Symbol 依赖，resolve 未注册时直接报错', () => {
  const token = Symbol('Config')
  registerClass(token, Store)
  provide(token, { port: 3000 })

  expect(resolve<{ port: number }>(token)).toEqual({ port: 3000 })
  expect(() => resolve(Symbol('Missing'))).toThrow('未注册')
})

test('provide 注册 falsy 值后 resolve 直接返回，不会重新解析', () => {
  const token = Symbol('Zero')
  provide(token, 0)

  expect(resolve<number>(token)).toBe(0)
})
