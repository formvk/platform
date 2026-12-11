import { useCallback, useEffect, useRef, useState } from 'react'

export interface UseRequestResult<T> {
  data: T | undefined
  loading: boolean
  error: unknown
  reload: () => void
}

/**
 * 统一维护异步请求的 data / loading / error，并在组件挂载时自动执行一次。
 * 只保留最新一次请求的结果，避免并发请求互相覆盖。
 */
export function useRequest<T>(request: () => Promise<T>): UseRequestResult<T> {
  const requestRef = useRef(request)
  const [version, setVersion] = useState(0)
  const [data, setData] = useState<T | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<unknown>(undefined)

  useEffect(() => {
    requestRef.current = request
  })

  useEffect(() => {
    let active = true

    const execute = async () => {
      try {
        const result = await requestRef.current()
        if (active) {
          setData(result)
          setLoading(false)
        }
      } catch (reason) {
        if (active) {
          setError(reason)
          setLoading(false)
        }
      }
    }

    void execute()

    return () => {
      active = false
    }
  }, [version])

  const reload = useCallback(() => {
    setLoading(true)
    setError(undefined)
    setVersion(value => value + 1)
  }, [])

  return { data, loading, error, reload }
}
