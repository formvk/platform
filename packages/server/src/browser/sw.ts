import type { LocalApiRequest, LocalApiResponse } from './local-api'
import { LOCAL_API_REQUEST, SW_REQUEST_TIMEOUT } from './rpc'

const scope = self as unknown as ServiceWorkerGlobalScope

scope.addEventListener('install', () => {
  void scope.skipWaiting()
})

scope.addEventListener('activate', event => {
  event.waitUntil(scope.clients.claim())
})

scope.addEventListener('fetch', event => {
  const url = new URL(event.request.url)

  if (url.origin !== scope.location.origin || !url.pathname.startsWith('/platform/api/')) {
    return
  }

  event.respondWith(handleRequest(event, `${url.pathname}${url.search}`))
})

/** 把 /platform/api 请求转交给发起请求的页面，再由页面转发给持有数据库的 worker。 */
async function handleRequest(event: FetchEvent, path: string): Promise<Response> {
  const clientId = event.clientId || event.resultingClientId
  const client = clientId ? await scope.clients.get(clientId) : undefined

  if (!client) {
    return jsonResponse({ message: '本地服务需要页面处于打开状态' }, 503)
  }

  const request: LocalApiRequest = {
    method: event.request.method,
    path,
    body: await event.request.text(),
  }

  const channel = new MessageChannel()
  const pending = new Promise<LocalApiResponse>(resolve => {
    const timer = setTimeout(() => resolve({ status: 503, body: { message: '本地服务未响应' } }), SW_REQUEST_TIMEOUT)

    channel.port1.onmessage = messageEvent => {
      clearTimeout(timer)
      resolve(messageEvent.data as LocalApiResponse)
    }
  })

  client.postMessage({ type: LOCAL_API_REQUEST, request }, [channel.port2])

  const response = await pending
  return jsonResponse(response.body, response.status)
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}
