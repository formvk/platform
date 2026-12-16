import { request } from './request'
import type { GreetingResult } from './types'

/** 问候语接口：首页用它展示服务端联通性 */
export class GreetingService {
  get(): Promise<GreetingResult> {
    return request.get<GreetingResult>('/hello').then(response => response.data)
  }
}

export const greetingService = new GreetingService()
