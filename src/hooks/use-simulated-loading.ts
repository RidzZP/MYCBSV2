import { useEffect, useState } from 'react'

/**
 * Simulates a query round-trip for faker-backed pages: returns `true`
 * whenever `key` changes, then `false` after `ms`. When a real backend
 * lands, replace call sites with the query's own `isLoading`.
 */
export function useSimulatedLoading(key: string, ms = 500) {
  const [readyKey, setReadyKey] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => setReadyKey(key), ms)
    return () => clearTimeout(timer)
  }, [key, ms])

  return readyKey !== key
}
