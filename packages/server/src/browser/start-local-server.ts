import type { WebContainerProcess } from '@webcontainer/api'

import {
  PAGE_REQUEST_TIMEOUT,
  type PageRequestMessage,
  type PageResponseMessage,
  type SqlRequest,
  type SqlResult,
} from './rpc'

/** 容器内 Nest 监听的端口，与线上服务保持一致 */
const CONTAINER_PORT = 3000

/** 容器里挂载的 Nest 单文件产物与启动命令 */
const ENTRY_FILE = 'server.cjs'

/** 数据库桥断掉后的重试间隔（毫秒） */
const RETRY_DELAY = 1000

declare global {
  interface Window {
    /** 本地服务启动后写入的接口前缀，@platform/shared 的 getAPIBase 会优先读取 */
    __PLATFORM_API_BASE__?: string
  }
}

let starting: Promise<void> | null = null

/**
 * 在浏览器里用 WebContainer 启动真实的 Nest：
 * 1. 取构建产物 local-server.cjs（容器入口，单文件，无需在容器内安装依赖）
 * 2. 启动容器并执行，等待 3000 端口就绪
 * 3. 把容器地址写进 window.__PLATFORM_API_BASE__，前端请求改由容器内的 Nest 响应
 * 4. 启动数据库桥，容器里的 SQL 经 worker 落到宿主的 OPFS 数据库
 */
export function startLocalServer(): Promise<void> {
  starting ??= start()
  return starting
}

async function start(): Promise<void> {
  try {
    if (!crossOriginIsolated) {
      throw new Error('页面缺少跨域隔离（COOP/COEP），WebContainer 无法启动')
    }

    const origin = await bootContainer()

    // 预览通道被网络/代理拦截时容器仍会启动，但页面访问不到，此时保留同源 /platform/api
    if (!(await canReach(origin))) {
      throw new Error(`容器内 Nest 已启动，但预览地址不可访问：${origin}`)
    }

    startDatabaseBridge(origin)
    window.__PLATFORM_API_BASE__ = `${origin}/api`
  } catch (error) {
    console.error('[local-server] 浏览器内 Nest 启动失败，/platform/api 将回退到网络请求', error)
  }
}

async function bootContainer(): Promise<string> {
  const source = await fetchBundle()
  const { WebContainer } = await import('@webcontainer/api')

  const container = await WebContainer.boot({ coep: 'credentialless' })
  await container.mount({
    'package.json': {
      file: {
        contents: JSON.stringify({ name: 'platform-server', private: true, type: 'commonjs', main: ENTRY_FILE }),
      },
    },
    [ENTRY_FILE]: { file: { contents: source } },
  })

  const ready = new Promise<string>(resolve => {
    container.on('server-ready', (port, url) => {
      if (port === CONTAINER_PORT) {
        resolve(url)
      }
    })
  })

  const process = await container.spawn('node', [ENTRY_FILE], { env: { PORT: String(CONTAINER_PORT) } })
  pipeOutput(process)

  return ready
}

async function fetchBundle(): Promise<string> {
  const response = await fetch(`${import.meta.env.BASE_URL}local-server.cjs`)

  if (!response.ok) {
    throw new Error(`未找到容器产物 local-server.cjs（${response.status}），请先执行 pnpm build:container`)
  }

  return response.text()
}

async function canReach(origin: string): Promise<boolean> {
  try {
    const response = await fetch(`${origin}/api/hello`)
    return response.ok
  } catch {
    return false
  }
}

/** 容器内 Nest 的日志转到页面控制台，方便定位容器里的启动问题 */
function pipeOutput(process: WebContainerProcess): void {
  void process.output.pipeTo(
    new WritableStream({
      write(chunk) {
        console.log(`[local-server] ${chunk.trimEnd()}`)
      },
    })
  )
}

/**
 * 建立容器与宿主数据库的通道：长轮询取容器里的待执行 SQL，
 * 交给页面专属 worker（持有 OPFS 数据库）执行后回填结果。
 */
function startDatabaseBridge(origin: string): void {
  const worker = new Worker(new URL('./db.worker.ts', import.meta.url), {
    type: 'module',
    name: 'platform-local-db',
  })
  const channel = new MessageChannel()
  const pending = new Map<string, (result: SqlResult) => void>()

  channel.port1.onmessage = event => {
    const message = event.data as PageResponseMessage
    const resolve = pending.get(message.id)

    if (!resolve) {
      return
    }

    pending.delete(message.id)
    resolve(
      message.ok
        ? { id: message.id, ok: true, rows: message.rows }
        : { id: message.id, ok: false, error: message.error }
    )
  }

  worker.postMessage({ type: 'connect' }, [channel.port2])
  void pollRequests(origin, channel.port1, pending)
}

async function pollRequests(
  origin: string,
  port: MessagePort,
  pending: Map<string, (result: SqlResult) => void>
): Promise<void> {
  for (;;) {
    try {
      const request = await nextRequest(origin)

      if (!request) {
        continue
      }

      await postResult(origin, await runInWorker(request, port, pending))
    } catch (error) {
      console.error('[local-server] 数据库桥中断，稍后重试', error)
      await delay(RETRY_DELAY)
    }
  }
}

async function nextRequest(origin: string): Promise<SqlRequest | null> {
  const response = await fetch(`${origin}/api/internal/db/next`)

  if (!response.ok) {
    throw new Error(`数据库桥长轮询失败（${response.status}）`)
  }

  const body = (await response.json()) as { request: SqlRequest | null }
  return body.request
}

async function postResult(origin: string, result: SqlResult): Promise<void> {
  await fetch(`${origin}/api/internal/db/results`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(result),
  })
}

function runInWorker(
  request: SqlRequest,
  port: MessagePort,
  pending: Map<string, (result: SqlResult) => void>
): Promise<SqlResult> {
  return new Promise(resolve => {
    const timer = setTimeout(() => {
      pending.delete(request.id)
      resolve({ id: request.id, ok: false, error: '本地数据库未响应' })
    }, PAGE_REQUEST_TIMEOUT)

    pending.set(request.id, result => {
      clearTimeout(timer)
      resolve(result)
    })

    const message: PageRequestMessage = { type: 'request', request }
    port.postMessage(message)
  })
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}
