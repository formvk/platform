import { Injectable } from '@nestjs/common'
import type { Greeting } from '@platform/types'

@Injectable()
export class AppService {
  getGreeting(): Greeting {
    return {
      message: 'Hello from NestJS',
      time: new Date().toISOString(),
    }
  }
}
