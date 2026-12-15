import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { NodeAdapter } from '@nestjs/platform-node'

import { ContainerModule } from './container.module'

async function bootstrap() {
  const app = await NestFactory.create(ContainerModule, new NodeAdapter())
  app.setGlobalPrefix('api')
  // 页面从 localhost:5xxx 跨域访问容器域名，Bearer 登录态不依赖 Cookie，放开来源即可
  app.enableCors({ origin: true })

  await app.listen(Number(process.env.PORT ?? 3000))
}

void bootstrap()
