import axios from 'axios'
import type { InternalAxiosRequestConfig } from 'axios'

/**
 * 解析浏览器内 Hono 的请求地址：交给 axios 拼出 baseURL、路径与 query，
 * 再去掉 /platform 前缀，这样得到的 /api/auth/login 与 Node 侧路由一致。
 */
export function resolveLocalRequestUrl(
  config: Pick<InternalAxiosRequestConfig, 'baseURL' | 'url' | 'params' | 'paramsSerializer'>
): string {
  const uri = axios.getUri({
    baseURL: config.baseURL,
    url: config.url,
    params: config.params,
    paramsSerializer: config.paramsSerializer,
  })

  return uri.replace(/^\/platform/, '')
}
