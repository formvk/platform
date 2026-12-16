import { serve } from '@hono/node-server'
import { createServerApp } from '@platform/server'
import { migrateNodeDatabase } from '@platform/server/node'

/**
 * Node 运行时入口：先执行与浏览器共用的迁移，再启动 Hono。
 * 数据目录由 PGLITE_DATA_DIR 决定，默认为 cwd 下的 pgdata。
 */
async function bootstrap() {
  await migrateNodeDatabase()

  const app = createServerApp()
  const port = Number(process.env.PORT ?? 3000)

  serve({ fetch: app.fetch, port }, info => {
    console.log(`[server] Hono 已启动：http://localhost:${info.port}/api/hello`)
  })
}

void bootstrap()
