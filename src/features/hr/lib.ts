import {
  addMonths,
  differenceInCalendarDays,
  format,
  parseISO,
  startOfDay,
} from 'date-fns'
import { type EmployeeDocument } from './data/schema'

/** Days ahead that count as "Expiring Soon". */
export const EXPIRING_DAYS = 30

/** Status buckets: A active / no expiry, E expiring ≤30d, X expired, I inactive. */
export type Bucket = 'A' | 'E' | 'X' | 'I'

export const bucketLabel: Record<Bucket, string> = {
  A: 'Active',
  E: 'Expiring Soon',
  X: 'Expired',
  I: 'Inactive',
}

export function bucketOf(doc: {
  isActive: boolean
  openEnded: boolean
  expiryDate: string
}): Bucket {
  if (!doc.isActive) return 'I'
  if (doc.openEnded || !doc.expiryDate) return 'A'
  const days = differenceInCalendarDays(
    parseISO(doc.expiryDate),
    startOfDay(new Date())
  )
  if (days < 0) return 'X'
  if (days <= EXPIRING_DAYS) return 'E'
  return 'A'
}

/** Status text in the employee detail list ("No Expiry" for open ended). */
export function hrdStatusText(doc: EmployeeDocument) {
  const b = bucketOf(doc)
  if (b === 'A' && (doc.openEnded || !doc.expiryDate)) return 'No Expiry'
  return bucketLabel[b]
}

/**
 * A renewal (an active doc of the same employee + type) supersedes an
 * expiring / expired one, so it is not counted in the summary cards.
 */
export function isSuperseded(doc: EmployeeDocument, all: EmployeeDocument[]) {
  const b = bucketOf(doc)
  if (b !== 'E' && b !== 'X') return false
  return all.some(
    (o) =>
      o.id !== doc.id &&
      o.staffId === doc.staffId &&
      o.typeId === doc.typeId &&
      bucketOf(o) === 'A'
  )
}

/** Effective bucket for counting: superseded docs drop out. */
export function countBucket(
  doc: EmployeeDocument,
  all: EmployeeDocument[]
): Bucket | null {
  const b = bucketOf(doc)
  if (b === 'I') return null
  if ((b === 'E' || b === 'X') && isSuperseded(doc, all)) return null
  return b
}

export const fmtDate = (value: string) =>
  value ? format(parseISO(value), 'dd MMM yyyy') : '-'

/** Expiry auto-filled from the type's validity months (legacy JS rule). */
export const expiryFromValidity = (issue: string, months: number) =>
  format(addMonths(parseISO(issue), months), 'yyyy-MM-dd')

export const fmtSize = (bytes: number) =>
  bytes >= 1_048_576
    ? `${(bytes / 1_048_576).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`

/** One or more numbers separated by "," ";" or new lines (SaveNotificationPic). */
export function parsePicNumbers(value: string): {
  numbers: string[]
  error?: string
} {
  const numbers: string[] = []
  for (const part of value.split(/[,;\r\n]+/)) {
    if (!part.trim()) continue
    const n = part.replace(/[^\d+]/g, '')
    if (!n) continue
    if (!/^\+?\d{6,20}$/.test(n))
      return {
        numbers,
        error: `Invalid PIC number "${part.trim()}". Each number must contain 6 to 20 digits (an optional leading + is allowed).`,
      }
    if (!numbers.includes(n)) numbers.push(n)
  }
  if (!numbers.length)
    return { numbers, error: 'At least one PIC number is required.' }
  return { numbers }
}
