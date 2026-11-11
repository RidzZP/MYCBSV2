import { useEffect, useState } from 'react'

/** Debounced copy of `value` (legacy search boxes debounce ~350ms). */
export function useDebouncedValue<T>(value: T, ms = 350) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return debounced
}

export type Tone = 'success' | 'danger' | 'warning' | 'info' | 'muted'

/** getStatusBadgeClass (EnggWmsRotables.aspx). */
export function statusTone(code: string, name = ''): Tone {
  const s = (code || name).trim().toUpperCase()
  const n = name.toUpperCase()
  if (['SVC', 'SERVICEABLE', 'SERVICABLE'].includes(s)) return 'success'
  if (
    ['UNSUC', 'USV', 'BER', 'EXP', 'FN'].includes(s) ||
    /UNSERVIC|SCRAP|EXPIRED|FULLY USED/.test(n)
  )
    return 'danger'
  if (
    ['RPR', 'INS', 'OH', 'CAL', 'CDU', 'OFC'].includes(s) ||
    /REPAIR|WORK|INSTALLED|OVERHAUL|CALIBRAT/.test(n)
  )
    return 'warning'
  return 'info'
}

/** Downloads rows as a CSV file (Excel export replacement). */
export function downloadCsv(
  filename: string,
  header: string[],
  rows: (string | number)[][]
) {
  const esc = (v: string | number) => {
    const s = String(v ?? '')
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [header, ...rows].map((r) => r.map(esc).join(',')).join('\n')
  const url = URL.createObjectURL(
    new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
  )
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

/** First error per field key. */
export type Errors<K extends string = string> = Partial<Record<K, string>>

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
