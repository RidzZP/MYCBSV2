import { useEffect, useState } from 'react'

/** Value that follows `value` after `ms` without changes. */
export function useDebounced<T>(value: T, ms = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return debounced
}

/** Clamp a page index after the list shrinks. */
export const clampPage = (page: number, total: number, pageSize: number) =>
  Math.min(page, Math.max(0, Math.ceil(total / pageSize) - 1))
