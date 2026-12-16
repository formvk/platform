import { fail, ok } from '../http'

test('ok 默认 message 为 ok', () => {
  expect(ok({ value: 1 })).toEqual({ code: 0, message: 'ok', data: { value: 1 } })
  expect(ok({ value: 1 }, 'created')).toEqual({ code: 0, message: 'created', data: { value: 1 } })
})

test('fail 的 data 默认为 null，也可以携带错误详情', () => {
  expect(fail(400, '请输入有效的邮箱地址')).toEqual({ code: 400, message: '请输入有效的邮箱地址', data: null })
  expect(fail(400, '参数校验失败', { email: '邮箱格式错误' })).toEqual({
    code: 400,
    message: '参数校验失败',
    data: { email: '邮箱格式错误' },
  })
})
