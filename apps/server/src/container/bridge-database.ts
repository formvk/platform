import type { SqlDatabase, SqlParameter } from '@platform/server'

export type BridgeMethod = 'all' | 'get' | 'run' | 'exec'

/** 容器交给宿主的 SQL 请求，id 由容器分配，宿主按 id 回填结果 */
export interface BridgeRequest {
  id: string
  method: BridgeMethod
  sql: string
  params?: readonly SqlParameter[]
}

export type BridgeResult = { id: string; ok: true; rows?: unknown } | { id: string; ok: false; error: string }

/** 长轮询等待新 SQL 的时长，宿主拿到空响应后会立刻重新轮询 */
const POLL_TIMEOUT = 15000

/** 单条 SQL 等待宿主回填的时长，页面关闭时尽快失败而不是挂住请求 */
const EXECUTE_TIMEOUT = 20000

interface PendingRequest {
  resolve: (rows: unknown) => void
  reject: (error: Error) => void
}

/**
 * 容器内的 SqlDatabase：SQL 不在容器里执行，而是排队交给宿主页面的 OPFS 数据库，
 * 这样容器内的真实 Nest 与浏览器里的数据仍然是同一份。
 */
export class BridgeSqlDatabase implements SqlDatabase {
  private readonly queue: BridgeRequest[] = []

  private readonly pending = new Map<string, PendingRequest>()

  private waiter: ((request: BridgeRequest | null) => void) | null = null

  async all<T>(sql: string, params?: readonly SqlParameter[]): Promise<T[]> {
    const rows = await this.execute('all', sql, params)
    return (rows ?? []) as T[]
  }

  async get<T>(sql: string, params?: readonly SqlParameter[]): Promise<T | undefined> {
    return (await this.execute('get', sql, params)) as T | undefined
  }

  async run(sql: string, params?: readonly SqlParameter[]): Promise<void> {
    await this.execute('run', sql, params)
  }

  async exec(sql: string): Promise<void> {
    await this.execute('exec', sql)
  }

  /** 宿主 worker 只有一条连接且按到达顺序执行，容器侧的事务直接复用自身即可 */
  async transaction<T>(work: (db: SqlDatabase) => Promise<T>): Promise<T> {
    return work(this)
  }

  /** 宿主长轮询取一条待执行 SQL，没有任务时挂起等待，超时返回 null */
  async next(): Promise<BridgeRequest | null> {
    const request = this.queue.shift()

    if (request) {
      return request
    }

    return new Promise(resolve => {
      const finish = (value: BridgeRequest | null) => {
        clearTimeout(timer)
        this.waiter = null
        resolve(value)
      }

      const timer = setTimeout(() => finish(null), POLL_TIMEOUT)
      this.waiter = value => finish(value)
    })
  }

  /** 宿主回填执行结果，未匹配到等待中的请求时直接忽略 */
  settle(result: BridgeResult): void {
    const pending = this.pending.get(result.id)

    if (!pending) {
      return
    }

    this.pending.delete(result.id)

    if (result.ok) {
      pending.resolve(result.rows)
      return
    }

    pending.reject(new Error(result.error))
  }

  private execute(method: BridgeMethod, sql: string, params?: readonly SqlParameter[]): Promise<unknown> {
    const request: BridgeRequest = { id: crypto.randomUUID(), method, sql, params }

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(request.id)
        reject(new Error('宿主本地数据库未响应'))
      }, EXECUTE_TIMEOUT)

      this.pending.set(request.id, {
        resolve: rows => {
          clearTimeout(timer)
          resolve(rows)
        },
        reject: error => {
          clearTimeout(timer)
          reject(error)
        },
      })

      if (this.waiter) {
        this.waiter(request)
        return
      }

      this.queue.push(request)
    })
  }
}
