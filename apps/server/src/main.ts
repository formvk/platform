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
    await new Promise<void>((resolve, reject) => {
      server.close(error => (error ? reject(error) : resolve()))
      // keep-alive 连接会一直等下去，热重载时强制断开
      if ('closeAllConnections' in server) {
        server.closeAllConnections()
      }
    })

    container.destroy()
    await closeDb()
  }
}

// dev 由 scripts/dev.mjs 通过 ssrLoadModule 加载并调用 start()，避免重复监听端口
if (!process.env.VITE_SERVER_DEV) {
  void start()
}
