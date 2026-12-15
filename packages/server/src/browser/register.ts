import type { LocalApiRequest, LocalApiResponse } from './local-api'
import { LOCAL_API_REQUEST, PAGE_REQUEST_TIMEOUT, type PageRequestMessage, type PageResponseMessage } from './rpc'

/**
 * 页面侧：启动专属 worker 并注册 Service Worker，让同源 /api 请求落到浏览器内的本地数据库。
 * 每个标签页各有一个 worker，通过 Web Locks 选主 + BroadcastChannel 转发实现多标签共享。
 */
export async function registerLocalServer(): Promise<void> {
  if (!('serviceWorker' in navigator)) {
    return
  }

  try {
    const worker = new Worker(new URL('./db.worker.ts', import.meta.url), {
      type: 'module',
      name: 'platform-local-db',
    })
    const channel = new MessageChannel()
    const pending = new Map<string, (response: LocalApiResponse) => void>()

    channel.port1.onmessage = event => {
      const message = event.data as PageResponseMessage
      const resolve = pending.get(message.id)

      if (!resolve) {
        return
      }

      pending.delete(message.id)
      resolve(message.ok ? message.response : { status: 500, body: { message: message.error } })
    }

    worker.postMessage({ type: 'connect' }, [channel.port2])

    navigator.serviceWorker.addEventListener('message', event => {
      const port = event.ports[0]
      const message = event.data as { type?: string; request?: LocalApiRequest } | null

      if (!port || message?.type !== LOCAL_API_REQUEST || !message.request) {
        return
      }

      void requestThroughWorker(message.request, channel.port1, pending).then(response => {
        port.postMessage(response)
      })
    })

    // dev 下 Service Worker 由 Vite 现场转换，固定用根路径与根作用域；
    // 构建产物挂在 /platform/ 下，用 /platform/sw.js + /platform/ 作用域，独立页也能拦截 /platform/api
    const base = import.meta.env.DEV ? '/' : location.pathname.startsWith('/platform/') ? '/platform/' : '/'

    await navigator.serviceWorker.register(`${base}sw.js`, { type: 'module', scope: base })
    await navigator.serviceWorker.ready

    // 首次注册时页面要等 clients.claim() 后才受控，否则首个 /api 请求会漏到网络
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>(resolve => {
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true })
      })
    }
  } catch (error) {
    console.error('[local-db] 本地服务启动失败，/api 将回退到网络请求', error)
  }
}

function requestThroughWorker(
  request: LocalApiRequest,
  port: MessagePort,
  pending: Map<string, (response: LocalApiResponse) => void>
): Promise<LocalApiResponse> {
  const id = crypto.randomUUID()

  return new Promise(resolve => {
    const timer = setTimeout(() => {
      pending.delete(id)
      resolve({ status: 503, body: { message: '本地数据库未响应' } })
    }, PAGE_REQUEST_TIMEOUT)

    pending.set(id, response => {
      clearTimeout(timer)
      resolve(response)
    })

    const message: PageRequestMessage = { type: 'request', id, request }
    port.postMessage(message)
  })
}
