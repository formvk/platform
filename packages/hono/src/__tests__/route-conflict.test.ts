import { Get, Post } from '..'

test('同一方法上只能声明一个路由装饰器', () => {
  const handler = () => undefined
  const context = { kind: 'method', name: 'same' } as unknown as ClassMethodDecoratorContext

  Get('one')(handler, context)

  expect(() => Post('one')(handler, context)).toThrow('只能声明一个路由装饰器')
})
