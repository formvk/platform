declare global {
  interface Window {
    /** 浏览器内本地服务（WebContainer）启动后写入的接口前缀 */
    __PLATFORM_API_BASE__?: string
  }
}

/** 四端统一的接口前缀，入口项目负责把 /platform/api 转发到后端 */
export const API_BASE = '/platform/api'

/**
 * 运行时接口前缀：浏览器内 Nest 启动后由容器域名接管，
 * 未启动时仍走同源 /platform/api（由 Vite 代理到本地服务端）。
 */
export function getAPIBase(): string {
  return window.__PLATFORM_API_BASE__ ?? API_BASE
}
