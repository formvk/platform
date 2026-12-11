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
    throw new Error(`请求失败（${response.status} ${response.statusText}）：${input}`)
  }

  return (await response.json()) as T
}
