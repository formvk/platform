import { Hono } from 'hono'
import type { Context } from 'hono'
import { z } from 'zod'

import { Body, Controller, Form, Get, Module, Param, Post, Query, Use, createRoot, errorHandler } from '..'

/** 覆盖前缀拼接、动态参数、静态路由优先、入参顺序与类/方法级中间件 */
@Controller('demo')
@Use(async (context, next) => {
  context.header('x-class', 'class')
  await next()
})
export class DemoController {
  @Get()
  index() {
    return { path: 'index' }
  }

  @Get(':id')
  detail(context: Context) {
    return { id: context.req.param('id') }
  }

  @Get('search')
  @Query(z.object({ keyword: z.string('请输入关键词').min(1, '请输入关键词') }))
  search(query: { keyword: string }) {
    return { keyword: query.keyword }
  }

  @Post('create')
  @Body(z.object({ title: z.string() }))
  create(body: { title: string }, context: Context) {
    context.status(201)
    return { title: body.title }
  }

  // 同时声明时参数按书写顺序排列，之后依次是 context 与 next
  @Post('mix')
  @Query(z.object({ page: z.coerce.number() }))
  @Body(z.object({ title: z.string() }))
  mix(query: { page: number }, body: { title: string }, context: Context, next: unknown) {
    return { page: query.page, title: body.title, method: context.req.method, hasNext: typeof next === 'function' }
  }

  @Get('scoped')
  @Use(async (context, next) => {
    context.header('x-method', 'method')
    await next()
  })
  scoped() {
    return { scoped: true }
  }

  @Get('empty')
  empty() {
    // 不返回值，验证挂载层把 data 归一为 null
  }

  @Post('upload')
  @Form(
    z.object({
      title: z.string('标题不能为空').min(1, '标题不能为空'),
      tags: z.array(z.string()).optional(),
      file: z.instanceof(File).optional(),
    })
  )
  upload(form: { title: string; tags?: string[]; file?: File }) {
    return { title: form.title, tags: form.tags ?? [], fileName: form.file?.name ?? null, size: form.file?.size ?? 0 }
  }

  @Get('params/:id/:name')
  @Param()
  rawParams(params: Record<string, string>) {
    return params
  }
}

@Module({ controllers: [DemoController] })
export class DemoModule {}

let app: Hono

beforeAll(() => {
  app = new Hono()
  app.onError(errorHandler)
  createRoot(app, '/api').mount(DemoModule)
})

test('@Controller 前缀拼接并返回统一信封', async () => {
  const response = await app.request('/api/demo')

  expect(response.status).toBe(200)
  await expect(response.json()).resolves.toEqual({ code: 0, message: 'ok', data: { path: 'index' } })
})

test('动态参数通过 context.req.param 读取，静态路由优先匹配', async () => {
  const detail = await app.request('/api/demo/42')
  await expect(detail.json()).resolves.toEqual({ code: 0, message: 'ok', data: { id: '42' } })

  const search = await app.request('/api/demo/search?keyword=abc')
  await expect(search.json()).resolves.toEqual({ code: 0, message: 'ok', data: { keyword: 'abc' } })
})

test('@Query 校验失败返回 400 与 schema 文案', async () => {
  const response = await app.request('/api/demo/search')

  expect(response.status).toBe(400)
  await expect(response.json()).resolves.toEqual({ code: 400, message: '请输入关键词', data: null })
})

test('@Body 解析请求体，context.status(201) 由挂载层沿用', async () => {
  const response = await app.request('/api/demo/create', {
    method: 'POST',
    body: JSON.stringify({ title: 'form' }),
    headers: { 'content-type': 'application/json' },
  })

  expect(response.status).toBe(201)
  await expect(response.json()).resolves.toEqual({ code: 0, message: 'ok', data: { title: 'form' } })
})

test('@Query 与 @Body 同时使用时按书写顺序传参，context 与 next 排在后面', async () => {
  const response = await app.request('/api/demo/mix?page=3', {
    method: 'POST',
    body: JSON.stringify({ title: 'form' }),
    headers: { 'content-type': 'application/json' },
  })

  await expect(response.json()).resolves.toEqual({
    code: 0,
    message: 'ok',
    data: { page: 3, title: 'form', method: 'POST', hasNext: true },
  })
})

test('控制器方法不返回值时 data 归一为 null', async () => {
  const response = await app.request('/api/demo/empty')

  expect(response.status).toBe(200)
  await expect(response.json()).resolves.toEqual({ code: 0, message: 'ok', data: null })
})

test('@Body 收到非法 JSON 时返回 400 与中文文案', async () => {
  const response = await app.request('/api/demo/create', {
    method: 'POST',
    body: '{bad',
    headers: { 'content-type': 'application/json' },
  })

  expect(response.status).toBe(400)
  await expect(response.json()).resolves.toEqual({ code: 400, message: '请求体不是合法的 JSON', data: null })
})

test('@Param() 不传 schema 时直接读取路由动态参数', async () => {
  const response = await app.request('/api/demo/params/42/demo')

  expect(response.status).toBe(200)
  await expect(response.json()).resolves.toEqual({
    code: 0,
    message: 'ok',
    data: { id: '42', name: 'demo' },
  })
})

test('@Form 解析 multipart 表单、合并重复字段并保留 File', async () => {
  const form = new FormData()
  form.append('title', 'hello')
  form.append('tags', 'a')
  form.append('tags', 'b')
  form.append('file', new File(['file-content'], 'demo.txt', { type: 'text/plain' }))

  const response = await app.request('/api/demo/upload', { method: 'POST', body: form })

  expect(response.status).toBe(200)
  await expect(response.json()).resolves.toEqual({
    code: 0,
    message: 'ok',
    data: { title: 'hello', tags: ['a', 'b'], fileName: 'demo.txt', size: 12 },
  })
})

test('@Form 校验失败返回 schema 文案', async () => {
  const form = new FormData()
  form.append('tags', 'a')

  const response = await app.request('/api/demo/upload', { method: 'POST', body: form })

  expect(response.status).toBe(400)
  await expect(response.json()).resolves.toEqual({ code: 400, message: '标题不能为空', data: null })
})

test('@Form 收到非表单请求体时返回 400 与中文文案', async () => {
  const response = await app.request('/api/demo/upload', {
    method: 'POST',
    body: JSON.stringify({ title: 'hello' }),
    headers: { 'content-type': 'application/json' },
  })

  expect(response.status).toBe(400)
  await expect(response.json()).resolves.toEqual({ code: 400, message: '请求体不是合法的表单数据', data: null })
})

test('读取请求体时的非 JSON 语法错误不被伪装成非法 JSON，按 500 处理', async () => {
  const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const body = new ReadableStream({
    start(controller) {
      controller.error(new Error('connection aborted'))
    },
  })
  const request = new Request('http://localhost/api/demo/create', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
    duplex: 'half',
  } as RequestInit)

  try {
    const response = await app.request(request)
    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toEqual({ code: 500, message: '服务器内部错误', data: null })
  } finally {
    errorSpy.mockRestore()
  }
})

test('方法级 @Use 只作用于自身路由，控制器级中间件同时生效', async () => {
  const scoped = await app.request('/api/demo/scoped')

  expect(scoped.headers.get('x-class')).toBe('class')
  expect(scoped.headers.get('x-method')).toBe('method')

  const index = await app.request('/api/demo')

  expect(index.headers.get('x-class')).toBe('class')
  expect(index.headers.get('x-method')).toBeNull()
})
