import { serve } from '@hono/node-server'
import { Container, closeDb, createServerApp } from '@platform/server'
import { migrateNodeDatabase } from '@platform/server/node'

/**
 * 启动 Hono：先执行与浏览器共用的迁移，再监听端口。
 * 返回关闭函数，dev 热重载时先关旧实例再重新加载。
 */
export async function start(): Promise<() => Promise<void>> {
  await migrateNodeDatabase()

  const container = new Container()
  const { app } = createServerApp(container)
  const port = Number(process.env.PORT ?? 3000)

  const server = serve({ fetch: app.fetch, port }, info => {
    console.log(`[server] Hono 已启动：http://localhost:${info.port}/api/hello`)
  })

  return async () => {
    try {
      await new Promise<void>((resolve, reject) => {
        server.close(error => (error ? reject(error) : resolve()))
        // keep-alive 连接会一直等下去，热重载时强制断开
        if ('closeAllConnections' in server) {
          server.closeAllConnections()
        }
      })
    } finally {
      // 无论 HTTP 服务关闭是否报错，都继续释放容器与数据库连接
      try {
        container.destroy()
      } finally {
        await closeDb()
      }
    }
  }
}

// dev 由 scripts/dev.mjs 通过 ssrLoadModule 加载并调用 start()，避免重复监听端口
if (!process.env.VITE_SERVER_DEV) {
  void (async () => {
    try {
      const close = await start()
      let closing = false

      const shutdown = (signal: NodeJS.Signals) => {
        if (closing) {
          return
        }

        closing = true
        void close()
          .catch(error => {
            console.error(`[server] 关闭失败（${signal}）`, error)
            process.exitCode = 1
          })
          .finally(() => process.exit(process.exitCode ?? 0))
      }

      process.once('SIGINT', () => shutdown('SIGINT'))
      process.once('SIGTERM', () => shutdown('SIGTERM'))
    } catch (error) {
      console.error('[server] 启动失败', error)
      process.exitCode = 1
    }
  })()
}
