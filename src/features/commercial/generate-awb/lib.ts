import { isEmail } from '../partners/lib'

/** Normalizes the email box: commas become ";" (legacy behaviour). */
export const normalizeEmailInput = (v: string) => v.replace(/,/g, ';')

export const splitEmails = (v: string) =>
  v
    .split(';')
    .map((e) => e.trim())
    .filter(Boolean)

/** Returns the invalid addresses (empty array = all valid). */
export const invalidEmails = (v: string) =>
  splitEmails(v).filter((e) => !isEmail(e))

export type GeneratedBatch = {
  awbs: string[]
  companyName: string
  assigned: boolean
  emails: string[]
}

/**
 * Same layout as the legacy Excel attachment (AWBGeneratedList_{company}):
 * prefix (3) | digits 4–7 | digits 8–11 | company name.
 */
export function batchToCsv(batch: GeneratedBatch) {
  const esc = (v: string) =>
    /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
  const lines = [
    ['Prefix', 'Serial 1', 'Serial 2', 'Company'].join(','),
    ...batch.awbs.map((a) =>
      [
        a.slice(0, 3),
        a.slice(3, 7),
        a.slice(7, 11),
        esc(batch.companyName),
      ].join(',')
    ),
  ]
  return lines.join('\r\n')
}

export function downloadBatch(batch: GeneratedBatch) {
  const blob = new Blob([batchToCsv(batch)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `AWBGeneratedList_${(batch.companyName || 'UNASSIGNED').replace(/[^\w-]+/g, '_')}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
