import { AxiosError, CanceledError } from 'axios'
import type { InternalAxiosRequestConfig } from 'axios'

/** 与 axios 内置适配器一致的超时与取消处理：超时抛 ECONNABORTED，signal 中止抛 CanceledError */
export function withRequestGuard<T>(task: Promise<T>, config: InternalAxiosRequestConfig): Promise<T> {
  const { timeout, signal } = config

  if (!timeout && !signal) {
    return task
  }

  return new Promise<T>((resolve, reject) => {
    let settled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    function cleanup(): void {
      if (timer) {
        clearTimeout(timer)
      }
      signal?.removeEventListener?.('abort', handleAbort)
    }

    function finish(settle: () => void): void {
      if (settled) {
        return
      }

      settled = true
      cleanup()
      settle()
    }

    function handleAbort(): void {
      finish(() => reject(new CanceledError('canceled', config)))
    }

    if (signal?.aborted) {
      handleAbort()
      return
    }

    if (timeout) {
      timer = setTimeout(() => {
        finish(() => reject(new AxiosError(`timeout of ${timeout}ms exceeded`, AxiosError.ECONNABORTED, config)))
      }, timeout)
    }

    signal?.addEventListener?.('abort', handleAbort, { once: true })

    task.then(
      value => finish(() => resolve(value)),
      error => finish(() => reject(error))
    )
  })
}
