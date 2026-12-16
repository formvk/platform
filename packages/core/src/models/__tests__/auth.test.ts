import { autorun } from '@formvk/reactive'
import { expect, test } from 'vite-plus/test'

import { AuthModel } from '../auth'

test('@observable 字段变更会驱动 autorun 重跑', () => {
  const model = new AuthModel()
  const seen: boolean[] = []

  const dispose = autorun(() => {
    seen.push(model.loading)
  })

  model.loading = true
  dispose()

  expect(seen).toEqual([false, true])
})

test('@computed 依赖 observable 计算派生状态', () => {
  const model = new AuthModel()
  const values: boolean[] = []

  model.token = 'token'
  model.user = { id: 1, email: 'demo@example.com' }

  const dispose = autorun(() => {
    values.push(model.signedIn)
  })

  model.user = undefined
  dispose()

  expect(values).toEqual([true, false])
})
