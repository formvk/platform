export async function requestJSON<T>(input: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json')
  }

  const response = await fetch(input, {
    ...init,
    headers,
  })

  if (!response.ok) {
    throw new Error(await readErrorMessage(response, input))
  }

  return (await response.json()) as T
}

/** 以 JSON 提交请求体，并复用 requestJSON 的错误处理 */
export function postJSON<T>(input: string, body: unknown, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  headers.set('Content-Type', 'application/json')

  return requestJSON<T>(input, {
    ...init,
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })
}

/** 优先透出服务端返回的 message，便于登录注册等场景直接展示 */
async function readErrorMessage(response: Response, input: string): Promise<string> {
  const fallback = `请求失败（${response.status} ${response.statusText}）：${input}`

  try {
    const body: unknown = await response.json()

    if (body && typeof body === 'object' && 'message' in body) {
      const message: unknown = body.message

      if (typeof message === 'string' && message) {
        return message
      }
      if (Array.isArray(message) && message.length > 0) {
        return message.join('；')
      }
    }
  } catch {
    // 响应体不是 JSON 时使用默认提示
  }

  return fallback
}
