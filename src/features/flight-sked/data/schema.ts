import { type BookingCustomer } from './constants'

export type SegmentKind =
  | 'flight'
  | 'avail'
  | 'maint'
  | 'layover'
  | 'turnaround'
  | 'blank'

export type PagUsage = Record<BookingCustomer['code'], number>

export type BookingSummary = {
  normalWeight: number
  normalBookings: number
  interlineWeight: number
  interlineBookings: number
}

/** Mirrors the columns of [FlightSegments] used by the Flight Sked pages. */
export type FlightSegment = {
  id: string
  tailNbr: string
  weekNbr: number
  /** e.g. "Day 3" (offset from PeriodStart, Monday = Day 1) */
  dayNbr: string
  versionNbr: string
  /** dd-MMM-yy */
  periodStart: string
  /** dd-MMM-yy */
  periodEnd: string
  instructionOfTheDay: string
  flightIndex: number
  kind: SegmentKind
  fltNbr: string

  /** Local schedule (dd-MMM-yy / HH:mm) */
  startDate: string
  stnStart: string
  timeStart: string
  ghrStart: string
  endDate: string
  stnEnd: string
  timeEnd: string
  ghrEnd: string

  /** UTC schedule (dd-MMM-yy / HH:mm) */
  utcStartDate: string
  utcStartTime: string
  utcEndDate: string
  utcEndTime: string
  estFltTime: string

  /** Actuals from ACActivities, "00:00" when not yet reported */
  atd: string
  ata: string
  depDelayCode: string
  depRemarks: string
  arrRemarks: string

  fltNbrBkClr: string
  timeBkClr: string

  maxPAG: number
  pag: PagUsage
  bookings: BookingSummary
}

export type Aircraft = {
  acReg: string
  acOrder: number
  maxPAG: number
}
