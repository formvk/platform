import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { NodeAdapter } from '@nestjs/platform-node'

import { AppModule } from './app.module'

async function bootstrap() {
  const app = await NestFactory.create(AppModule, new NodeAdapter())
  app.setGlobalPrefix('api')

  const port = Number(process.env.PORT ?? 3000)
  await app.listen(port)
}

void bootstrap()
