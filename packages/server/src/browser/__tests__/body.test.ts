import { isTextContentType, readLocalServerResponseBody, toFetchBody, toLocalServerRequestBody } from '../body'

test('字符串按文本发送，普通对象兜底成 JSON 文本', async () => {
  expect(await toLocalServerRequestBody('a=1')).toEqual({ kind: 'text', data: 'a=1' })
  expect(await toLocalServerRequestBody({ name: 'jack' })).toEqual({ kind: 'text', data: '{"name":"jack"}' })
  expect(await toLocalServerRequestBody(undefined)).toEqual({ kind: 'none' })
})

test('FormData 拆成可克隆条目，重建后字段与文件都不丢', async () => {
  const form = new FormData()
  form.append('name', 'jack')
  form.append('avatar', new File([new Uint8Array([1, 2, 3])], 'a.png', { type: 'image/png' }))

  const body = await toLocalServerRequestBody(form)
  expect(body.kind).toBe('form')
  if (body.kind !== 'form') {
    throw new Error('FormData 应转成 form 请求体')
  }

  expect(body.entries[0]).toEqual({ name: 'name', value: 'jack' })
  expect(body.entries[1]).toMatchObject({ name: 'avatar', file: { name: 'a.png', type: 'image/png' } })

  const rebuilt = toFetchBody(body) as FormData
  expect(rebuilt.get('name')).toBe('jack')

  const file = rebuilt.get('avatar') as File
  expect(file.name).toBe('a.png')
  expect(file.type).toBe('image/png')
  expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
})

test('URLSearchParams 按表单文本发送，TypedArray 只取自身片段', async () => {
  expect(await toLocalServerRequestBody(new URLSearchParams({ a: '1' }))).toEqual({ kind: 'text', data: 'a=1' })

  const view = new Uint8Array([0, 1, 2, 3]).subarray(1, 3)
  const body = await toLocalServerRequestBody(view)

  expect(body.kind).toBe('binary')
  if (body.kind === 'binary') {
    expect(new Uint8Array(body.data)).toEqual(new Uint8Array([1, 2]))
  }
})

test('按 Content-Type 区分文本与二进制', () => {
  expect(isTextContentType('application/json; charset=utf-8')).toBe(true)
  expect(isTextContentType('text/csv')).toBe(true)
  expect(isTextContentType('application/vnd.api+json')).toBe(true)
  expect(isTextContentType('image/png')).toBe(false)
  expect(isTextContentType('application/octet-stream')).toBe(false)
  expect(isTextContentType(null)).toBe(true)
})

test('响应体按 Content-Type 读出，二进制保持字节不变', async () => {
  const text = await readLocalServerResponseBody(
    new Response('{"code":0}', { headers: { 'content-type': 'application/json' } })
  )
  expect(text).toEqual({ kind: 'text', data: '{"code":0}' })

  const binary = await readLocalServerResponseBody(
    new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } })
  )
  expect(binary.kind).toBe('binary')
  if (binary.kind === 'binary') {
    expect(new Uint8Array(binary.data)).toEqual(new Uint8Array([1, 2, 3]))
  }
})
