import { join } from 'node:path'

import { serve } from '@hono/node-server'
import { createServerApp, pgliteMigrations, runMigrations } from '@platform/server'
import { createNodePglite } from '@platform/server/node'

/**
 * Node 运行时入口：PGlite 的数据目录固定在 apps/server/data 下，
 * 同一个 Hono 应用在浏览器里由 PGlite（IndexedDB）驱动，业务代码完全共用。
 */
async function bootstrap() {
  const client = createNodePglite(join(process.cwd(), 'data', 'platform'))
  await client.waitReady
  await runMigrations(client, pgliteMigrations)

  const app = createServerApp({ client })
  const port = Number(process.env.PORT ?? 3000)

  serve({ fetch: app.fetch, port }, info => {
    console.log(`[server] Hono 已启动：http://localhost:${info.port}/api/hello`)
  })
}

void bootstrap()
