/**
 * 浏览器内本地服务的请求 / 响应体。
 * BroadcastChannel 只能结构化克隆，FormData 与 File 不可克隆，因此统一拆成可克隆的结构：
 * 文本走 string，二进制走 ArrayBuffer，表单走条目列表，转发时不丢字节也不需要 base64。
 */
export type LocalServerRequestBody =
  | { kind: 'none' }
  | { kind: 'text'; data: string }
  | { kind: 'binary'; data: ArrayBuffer }
  | { kind: 'form'; entries: LocalServerFormEntry[] }

export type LocalServerFormEntry = { name: string; value: string } | { name: string; file: LocalServerFileEntry }

export interface LocalServerFileEntry {
  name: string
  type: string
  data: ArrayBuffer
}

export type LocalServerResponseBody = { kind: 'text'; data: string } | { kind: 'binary'; data: ArrayBuffer }

/** 按内容类型判定的纯文本分支：JSON / XML / 表单 / 普通文本都在这里 */
const TEXT_CONTENT_TYPE =
  /^(?:text\/|application\/(?:json|xml|javascript|graphql|x-www-form-urlencoded)|[^;]+\+(?:json|xml))/

/** axios 在进 adapter 前已经把普通对象序列化成字符串，这里只需要区分剩下的几种载体 */
export async function toLocalServerRequestBody(data: unknown): Promise<LocalServerRequestBody> {
  if (data === undefined || data === null) {
    return { kind: 'none' }
  }

  if (typeof data === 'string') {
    return { kind: 'text', data }
  }

  if (data instanceof FormData) {
    return { kind: 'form', entries: await toFormEntries(data) }
  }

  if (data instanceof URLSearchParams) {
    return { kind: 'text', data: data.toString() }
  }

  if (data instanceof Blob) {
    return { kind: 'binary', data: await data.arrayBuffer() }
  }

  if (data instanceof ArrayBuffer) {
    return { kind: 'binary', data }
  }

  if (ArrayBuffer.isView(data)) {
    return { kind: 'binary', data: toArrayBuffer(data) }
  }

  return { kind: 'text', data: JSON.stringify(data) }
}

/** 还原成 fetch 的 body：FormData 需要重建，浏览器会重新生成 multipart 的 boundary */
export function toFetchBody(body: LocalServerRequestBody): BodyInit | undefined {
  if (body.kind === 'none') {
    return undefined
  }

  if (body.kind === 'form') {
    const form = new FormData()

    for (const entry of body.entries) {
      if ('file' in entry) {
        form.append(entry.name, new File([entry.file.data], entry.file.name, { type: entry.file.type }))
      } else {
        form.append(entry.name, entry.value)
      }
    }

    return form
  }

  return body.data
}

export function isTextContentType(contentType: string | null | undefined): boolean {
  if (!contentType) {
    return true
  }

  return TEXT_CONTENT_TYPE.test(contentType.trim().toLowerCase())
}

/** 文本按原样读出，其余按二进制读出，二进制在转发链路上保持完整 */
export async function readLocalServerResponseBody(response: Response): Promise<LocalServerResponseBody> {
  if (isTextContentType(response.headers.get('content-type'))) {
    return { kind: 'text', data: await response.text() }
  }

  return { kind: 'binary', data: await response.arrayBuffer() }
}

async function toFormEntries(form: FormData): Promise<LocalServerFormEntry[]> {
  return Promise.all(
    [...form.entries()].map(async ([name, value]): Promise<LocalServerFormEntry> => {
      if (typeof value === 'string') {
        return { name, value }
      }

      return { name, file: { name: value.name, type: value.type, data: await value.arrayBuffer() } }
    })
  )
}

/** TypedArray / DataView 只取自己那一段，避免把底层整个 buffer 传出去 */
function toArrayBuffer(view: ArrayBufferView): ArrayBuffer {
  return view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength) as ArrayBuffer
}
