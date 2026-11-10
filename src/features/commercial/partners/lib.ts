import { useEffect, useState } from 'react'
import {
  differenceInCalendarDays,
  format,
  parseISO,
  startOfDay,
} from 'date-fns'
import { EXPIRING_DAYS } from '../data/constants'
import { departmentName } from '../data/mock'
import { type PartnerDocument } from '../data/schema'

/** Debounced copy of `value` (search boxes, 350ms like the legacy page). */
export function useDebouncedValue<T>(value: T, ms = 350) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return debounced
}

export type DocStatus = 'Expired' | 'Expiring' | 'Active'

export const docStatusColor: Record<DocStatus, string> = {
  Active: '#28a745',
  Expiring: '#e0a800',
  Expired: '#b02a37',
}

/** Sort rank: Expired first, then Expiring, then Active. */
export const docStatusRank: Record<DocStatus, number> = {
  Expired: 0,
  Expiring: 1,
  Active: 2,
}

/**
 * Legacy rule (CustomerCompanies.aspx.vb): Expired = expiry < today and not
 * open ended; Expiring = expiry <= today + 30 days; otherwise Active.
 */
export function docStatus(doc: PartnerDocument): {
  status: DocStatus
  days: number
} {
  if (doc.openEnded || !doc.expiryDate) return { status: 'Active', days: 0 }
  const days = differenceInCalendarDays(
    parseISO(doc.expiryDate),
    startOfDay(new Date())
  )
  if (days < 0) return { status: 'Expired', days: -days }
  if (days <= EXPIRING_DAYS) return { status: 'Expiring', days }
  return { status: 'Active', days }
}

export function docStatusText(doc: PartnerDocument) {
  const { status, days } = docStatus(doc)
  if (status === 'Expired') return `Expired ${days} day(s) ago`
  if (status === 'Expiring')
    return days === 0 ? 'Expires today' : `Expiring in ${days} day(s)`
  return 'Active'
}

/** yyyy-MM-dd -> "dd MMM yyyy" */
export const fmtDate = (iso: string | null) =>
  iso ? format(parseISO(iso), 'dd MMM yyyy') : '-'

export const dash = (v: string) => (v?.trim() ? v : '-')

export const normalizeText = (v: string) => v.toLowerCase().trim()

/** Clamp a page index after the row count changed. */
export const clampPage = (page: number, total: number, size: number) =>
  Math.min(page, Math.max(0, Math.ceil(total / size) - 1))

export const EXPIRING_LEGEND = `Expiring = document expires within ${EXPIRING_DAYS} days. You can only edit or delete partners of your own department.`

export const isCommercialDept = (deptId: number) =>
  /commercial/i.test(departmentName(deptId))

/** "Booking Name" is only used by the Commercial department. */
export const bookingNameHeader = (deptFilter: number) =>
  deptFilter === 0
    ? 'Booking Name / Customer Id'
    : isCommercialDept(deptFilter)
      ? 'Booking Name'
      : 'Customer Id'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const isEmail = (v: string) => EMAIL_RE.test(v.trim())
