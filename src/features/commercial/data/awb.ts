import { AWB_PREFIX } from './constants'

/**
 * AWB number helpers. An AWB is 11 digits: 3-digit airline prefix +
 * 7-digit serial + 1 check digit, where check digit = serial mod 7.
 * Displayed as "585-12345675".
 */

export const awbCheckDigit = (serial: number) => serial % 7

/** Builds an 11-digit AWB, zero-padding the serial (the legacy code didn't). */
export function makeAwb(serial: number, prefix = AWB_PREFIX) {
  const s = String(serial).padStart(7, '0')
  return `${prefix}${s}${awbCheckDigit(serial)}`
}

/** Strips spaces / dashes: "585-1234 5675" -> "58512345675". */
export const normalizeAwb = (value: string) => value.replace(/[\s-]/g, '')

/** "58512345675" -> "585-12345675" */
export function formatAwb(value: string) {
  const v = normalizeAwb(value)
  return v.length === 11 ? `${v.slice(0, 3)}-${v.slice(3)}` : value
}

export type AwbIssue = 'length' | 'checkDigit'

/** Legacy "Len.Issue" / "Invalid AWB" checks. */
export function validateAwb(value: string): AwbIssue | null {
  const v = normalizeAwb(value)
  if (!/^\d{11}$/.test(v)) return 'length'
  const serial = Number(v.slice(3, 10))
  if (awbCheckDigit(serial) !== Number(v[10])) return 'checkDigit'
  return null
}

export const awbIssueLabel: Record<AwbIssue, string> = {
  length: 'Len.Issue — AWB must be 11 digits',
  checkDigit: 'Invalid AWB — check digit mismatch (serial mod 7)',
}

export const serialOf = (awb: string) => Number(normalizeAwb(awb).slice(3, 10))
