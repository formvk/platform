import { AxiosHeaders } from 'axios'
import type { InternalAxiosRequestConfig } from 'axios'

import { withRequestGuard } from '../request-guard'

function createConfig(overrides: Partial<InternalAxiosRequestConfig> = {}): InternalAxiosRequestConfig {
  return { headers: new AxiosHeaders(), ...overrides }
}

test('withRequestGuard 超时抛 ECONNABORTED', async () => {
  await expect(
    withRequestGuard(new Promise<never>(() => undefined), createConfig({ timeout: 10 }))
  ).rejects.toMatchObject({ code: 'ECONNABORTED' })
})

test('withRequestGuard 响应 signal 中止抛 CanceledError', async () => {
  const controller = new AbortController()
  const pending = withRequestGuard(new Promise<never>(() => undefined), createConfig({ signal: controller.signal }))

  controller.abort()

  await expect(pending).rejects.toMatchObject({ code: 'ERR_CANCELED' })
})

test('withRequestGuard 正常返回原任务结果', async () => {
  await expect(withRequestGuard(Promise.resolve('ok'), createConfig())).resolves.toBe('ok')
})
