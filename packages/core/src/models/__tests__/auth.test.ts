import { autorun } from '@formvk/reactive'
import { UserRole } from '@platform/types'
import { AxiosError } from 'axios'
import type { AxiosAdapter, AxiosResponse } from 'axios'

import { request } from '../../services/request'
import { readAuthToken, saveAuthToken } from '../../shared/auth'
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
  model.user = {
    id: 1,
    email: 'demo@example.com',
    username: 'demo',
    avatar: '',
    role: UserRole.User,
    canCreateTeamWorkspace: false,
    personalWorkspaceId: 'ws_personal',
  }

  const dispose = autorun(() => {
    values.push(model.signedIn)
  })

  model.user = undefined
  dispose()

  expect(values).toEqual([true, false])
})

function installWindowStorage(): () => void {
  const store = new Map<string, string>()
  const windowStub = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value)
      },
      removeItem: (key: string) => {
        store.delete(key)
      },
    },
    location: {
      pathname: '/',
      search: '',
      hash: '',
      replace: () => undefined,
    },
  }

  const target = globalThis as { window?: unknown }
  const previous = target.window
  target.window = windowStub

  return () => {
    if (previous === undefined) {
      delete target.window
      return
    }

    target.window = previous
  }
}

function create401Adapter(): AxiosAdapter {
  return async config => {
    const response: AxiosResponse = {
      data: { code: 401, message: '登录状态已失效，请重新登录', data: null },
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config,
    }

    throw new AxiosError('Request failed with status code 401', 'ERR_BAD_REQUEST', config, undefined, response)
  }
}

test('restore 遇到网络错误保留本地 token，不把用户踢下线', async () => {
  const restoreWindow = installWindowStorage()
  const originalAdapter = request.defaults.adapter
  const networkError: AxiosAdapter = async config => {
    throw new AxiosError('Network Error', 'ERR_NETWORK', config)
  }

  try {
    request.defaults.adapter = networkError
    saveAuthToken('token-1')

    const model = new AuthModel()
    await model.restore()

    expect(model.user).toBeUndefined()
    expect(readAuthToken()).toBe('token-1')
  } finally {
    request.defaults.adapter = originalAdapter
    restoreWindow()
  }
})

test('restore 遇到 401 时清理本地 token', async () => {
  const restoreWindow = installWindowStorage()
  const originalAdapter = request.defaults.adapter

  try {
    request.defaults.adapter = create401Adapter()
    saveAuthToken('token-expired')

    const model = new AuthModel()
    await model.restore()

    expect(model.user).toBeUndefined()
    expect(readAuthToken()).toBeUndefined()
  } finally {
    request.defaults.adapter = originalAdapter
    restoreWindow()
  }
})
