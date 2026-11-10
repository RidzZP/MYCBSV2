import { useEffect, useRef, useState } from 'react'

/**
 * Scroll a result section into view after a user selection (date, period…).
 * Scrolls immediately (onto the skeleton) and once more when `loading`
 * finishes, since the real content is usually taller than the skeleton.
 * Attach `ref` to the target and call `requestScroll()` from the handler.
 */
export function useScrollAfterLoad<T extends HTMLElement = HTMLDivElement>(
  loading: boolean
) {
  const ref = useRef<T>(null)
  const pending = useRef(false)
  const [request, setRequest] = useState(0)

  useEffect(() => {
    if (!pending.current) return
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    if (!loading) pending.current = false
  }, [request, loading])

  const requestScroll = () => {
    pending.current = true
    setRequest((n) => n + 1)
  }

  return { ref, requestScroll }
}
