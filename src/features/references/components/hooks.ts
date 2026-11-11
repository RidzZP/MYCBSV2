import { useEffect, useState } from 'react'

/** Value that follows `value` after `ms` of inactivity. */
export function useDebouncedValue<T>(value: T, ms = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return debounced
}

/** Open state for a set of accordion sections + an "Expand all" toggle. */
export function useSectionState(ids: string[], initiallyOpen = true) {
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [expandAll, setExpandAllState] = useState(initiallyOpen)
  const isOpen = (id: string) => open[id] ?? expandAll
  const toggle = (id: string, o: boolean) => setOpen((m) => ({ ...m, [id]: o }))
  const setExpandAll = (o: boolean) => {
    setExpandAllState(o)
    setOpen(Object.fromEntries(ids.map((id) => [id, o])))
  }
  return { isOpen, toggle, expandAll, setExpandAll }
}
