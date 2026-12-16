import type { MockRoutes } from '../request'
import type { GreetingResult } from '../types'

/** 问候语域 mock：结构对齐后端 /hello，文案标明数据来源 */
export const greetingMockRoutes: MockRoutes = {
  'GET /hello': (): GreetingResult => ({ message: 'Hello from mock', time: new Date().toISOString() }),
}
