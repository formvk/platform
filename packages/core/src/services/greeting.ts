import { request } from './request'
import type { GreetingResult } from './types'

/** 问候语接口：首页用它展示服务端联通性 */
export class GreetingService {
  /** GET /hello */
  readonly get = request.createGet<GreetingResult>('/hello')
}

export const greetingService = new GreetingService()
