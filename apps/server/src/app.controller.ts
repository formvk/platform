import { Controller, Get } from '@nestjs/common'
import { createGetGreeting, systemClock } from '@platform/server'

const getGreeting = createGetGreeting(systemClock)

@Controller()
export class AppController {
  @Get('hello')
  getHello() {
    return getGreeting()
  }
}
