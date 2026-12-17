import { createServer } from 'vite'

/**
 * Node 服务端 dev：Vite 的 SSR 模块加载器负责 TS 转译、alias 与依赖图，
 * 文件变化时先关闭旧的 Hono 实例再重新加载入口，实现热重载。
 */
process.env.VITE_SERVER_DEV = '1'

const vite = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
})

let stop = null
let reloading = false
let queued = false

async function reload() {
  if (reloading) {
    queued = true
    return
  }

  reloading = true

  try {
    await stop?.()
    stop = null

    const module = await vite.ssrLoadModule('/src/main.ts')
    stop = await module.start()
  } catch (error) {
    console.error('[server] 启动失败', error)
  } finally {
    reloading = false

    if (queued) {
      queued = false
      void reload()
    }
  }
}

await reload()

vite.watcher.on('change', file => {
  if (!/\.(?:ts|mts|sql)$/.test(file) || file.includes('node_modules')) {
    return
  }

  // Vite 自己的失效处理要等它内部监听器跑完，这里先手动失效，保证重新加载拿到新代码
  for (const mod of vite.moduleGraph.getModulesByFile(file) ?? []) {
    vite.moduleGraph.invalidateModule(mod)
  }

  void reload()
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    void (async () => {
      await stop?.()
      await vite.close()
      process.exit(0)
    })()
  })
}
