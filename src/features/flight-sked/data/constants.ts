/**
 * Constants migrated from MyCbs (MYAirmarkCRS) Flight Sked pages.
 * Colors follow the legacy legend images and DraftSchedule "LG:[n]" codes.
 */

export type BookingCustomer = {
  code: 'AAE' | 'AAC' | 'MYI' | 'MYG' | 'MYJ'
  /** Legacy legend code used in instruction text: LG:[n] */
  legendCode: number
  name: string
  color: string
}

export const bookingCustomers: BookingCustomer[] = [
  { code: 'AAE', legendCode: 1, name: 'AA Express', color: '#FF99FF' },
  { code: 'AAC', legendCode: 2, name: 'AA Cargo', color: '#FF0066' },
  { code: 'MYI', legendCode: 3, name: 'MYIndo', color: '#FFFF00' },
  { code: 'MYG', legendCode: 4, name: 'MYGlobal', color: '#7092BE' },
  { code: 'MYJ', legendCode: 5, name: 'MYJet', color: '#B97A57' },
]

/** Background colors used by the legacy segment renderer. */
export const segmentColors = {
  avail: '#66FF99',
  maint: '#F4B084',
  blank: '#D0CECE',
  normal: '#FFFFFF',
  tailHeader: '#FFFF99',
  onTime: '#90EE90', // css "lightgreen"
  delayed: '#B00000',
} as const

/** Legacy fallback when the aircraft has no MaxPAG configured. */
export const DEFAULT_MAX_PAG = 8

/** Minutes after STD before a departure is considered delayed (UTC Day Sked). */
export const DELAY_THRESHOLD_MINUTES = 15

export const DATE_FORMAT = 'dd-MMM-yy'

/** Each aircraft-day row always shows this many blocks (flights + fillers). */
export const BLOCKS_PER_ROW = 10

/** Colors assigned by Draft Sked to non-flight lines (GenerateBodyQueries). */
export const nonFlightColors = {
  layover: '#B7B7B7', // LAYOVER / WCA OWN / AOG
  turnaround: '#33A652', // TURNAROUND / nHR / nMIN
  maintenance: '#FF0000',
  other: '#34A853',
} as const

export function nonFlightColor(text: string): string {
  const t = text.toUpperCase()
  if (t.includes('LAYOVER') || t.includes('WCA OWN') || t.includes('AOG'))
    return nonFlightColors.layover
  if (
    t.includes('TURNAROUND') ||
    /[0-9]+HR./i.test(text) ||
    /[0-9]+MIN.*/i.test(text)
  )
    return nonFlightColors.turnaround
  if (t.includes('MAINTENANCE')) return nonFlightColors.maintenance
  return nonFlightColors.other
}
