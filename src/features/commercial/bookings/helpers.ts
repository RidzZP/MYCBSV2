import { addDays, isValid, parse } from 'date-fns'
import { DEFAULT_MAX_PAG } from '@/features/flight-sked/data/constants'
import {
  formatSkedDate,
  parseSkedDate,
} from '@/features/flight-sked/data/flight-segments'
import {
  type FlightSegment,
  type PagUsage,
} from '@/features/flight-sked/data/schema'
import { normalizeAwb } from '../data/awb'
import {
  AWB_PREFIX,
  bookingGroups,
  CBM_PER_PAG,
  emptyAttributes,
  PIVOT_WEIGHT,
} from '../data/constants'
import { currentUser, getFlightsByDate, staffById } from '../data/mock'
import {
  type Allotment,
  allotmentKey,
  type AwbRecord,
  type Booking,
  bookingLegs,
  type FlightLeg,
} from '../data/schema'

export const flightKey = (f: FlightSegment) =>
  `${f.fltNbr}|${f.startDate}|${f.stnStart}`

export const DATE_RE = /^\d{2}-[A-Z][a-z]{2}-\d{2}$/

/** Strict dd-MMM-yy check (legacy inline-edit validation). */
export function isSkedDate(value: string) {
  if (!DATE_RE.test(value)) return false
  return isValid(parse(value, 'dd-MMM-yy', new Date()))
}

const toDateTime = (date: string, time: string) => {
  const d = parseSkedDate(date)
  const [h, m] = time.split(':').map(Number)
  d.setHours(h || 0, m || 0, 0, 0)
  return d
}

export const departureOf = (f: FlightSegment) =>
  toDateTime(f.startDate, f.timeStart)
export const arrivalOf = (f: FlightSegment) =>
  toDateTime(f.endDate || f.startDate, f.timeEnd)

/** Does booking `b` fly on segment `f` (any of its legs)? */
export const onFlight = (
  b: Booking,
  f: { fltNbr: string; startDate: string }
) =>
  bookingLegs(b).some((l) => l.fltNbr === f.fltNbr && l.fltDate === f.startDate)

/** Published segment for a leg, if the flight exists in the schedule. */
export function segmentOfLeg(leg: FlightLeg): FlightSegment | null {
  if (!leg.fltNbr || !isSkedDate(leg.fltDate)) return null
  return (
    getFlightsByDate(parseSkedDate(leg.fltDate)).find(
      (f) => f.fltNbr === leg.fltNbr && (!leg.from || f.stnStart === leg.from)
    ) ?? null
  )
}

export const legOfSegment = (f: FlightSegment): FlightLeg => ({
  fltNbr: f.fltNbr,
  fltDate: f.startDate,
  from: f.stnStart,
  to: f.stnEnd,
})

export const activeBookingsOn = (
  bookings: Booking[],
  f: { fltNbr: string; startDate: string }
) => bookings.filter((b) => !b.deleted && onFlight(b, f))

/** Load capacities: FlightSegments has MaxPAG only; weight/volume derive from it. */
export function capacityOf(f: FlightSegment) {
  const maxPag = f.maxPAG || DEFAULT_MAX_PAG
  return {
    maxPag,
    maxWeight: maxPag * PIVOT_WEIGHT,
    maxVolume: Math.round(maxPag * CBM_PER_PAG),
  }
}

export type FlightLoad = {
  confirmed: number
  total: number
  usedPag: number
  usedWeight: number
  usedVolume: number
  pag: PagUsage
  normalWeight: number
  normalBookings: number
  interlineWeight: number
  interlineBookings: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** Sums the active bookings of a flight (fixes the legacy double counting). */
export function loadOf(bookings: Booking[]): FlightLoad {
  const pag: PagUsage = { AAE: 0, AAC: 0, MYI: 0, MYG: 0, MYJ: 0 }
  const load: FlightLoad = {
    confirmed: 0,
    total: bookings.length,
    usedPag: 0,
    usedWeight: 0,
    usedVolume: 0,
    pag,
    normalWeight: 0,
    normalBookings: 0,
    interlineWeight: 0,
    interlineBookings: 0,
  }
  for (const b of bookings) {
    if (b.statusId !== 1) load.confirmed++
    load.usedPag += b.estPag
    load.usedWeight += b.weight
    load.usedVolume += b.volume
    const code = bookingGroups.find((g) => g.id === b.bookingGroup)?.code
    if (code) pag[code] = round2(pag[code] + b.estPag)
    const normal = b.awbNbrs.some((a) => normalizeAwb(a).startsWith(AWB_PREFIX))
    if (normal) {
      load.normalWeight += b.weight
      load.normalBookings++
    } else {
      load.interlineWeight += b.weight
      load.interlineBookings++
    }
  }
  load.usedPag = round2(load.usedPag)
  load.usedVolume = round2(load.usedVolume)
  return load
}

export const findAllotment = (allotments: Allotment[], f: FlightSegment) =>
  allotments.find(
    (a) => a.key === allotmentKey(f.fltNbr, f.startDate, f.stnStart)
  )

/** Connecting flights: depart flight-1's end station within 2 days of arrival. */
export function connectingFlights(first: FlightSegment): FlightSegment[] {
  const arrival = arrivalOf(first)
  const limit = addDays(arrival, 2)
  const day = parseSkedDate(first.startDate)
  return [0, 1, 2, 3]
    .flatMap((d) => getFlightsByDate(addDays(day, d)))
    .filter(
      (f) =>
        f.stnStart === first.stnEnd &&
        f.stnEnd !== first.stnStart &&
        f.stnEnd !== first.stnEnd &&
        departureOf(f) > arrival &&
        departureOf(f) <= limit
    )
    .sort((a, b) => departureOf(a).getTime() - departureOf(b).getTime())
}

/** Edit / Select / Delete only for bookings of the user's own group. */
export const canModify = (b: Booking) =>
  currentUser.isSuperUser ||
  staffById(b.agentId)?.bookingGroup === currentUser.bookingGroup

/** Session("BookingGroup") = 0 -> view only. */
export const isViewOnly = currentUser.bookingGroup === 0

export type AwbWarning = { awb: string; messages: string[] }

/** "Prev.Used" — the AWB is already used by another booking. */
export function isPrevUsed(
  awbs: AwbRecord[],
  awb: string,
  ownBookingId: number | null
) {
  const rec = awbs.find((r) => r.awb === normalizeAwb(awb))
  return (
    !!rec &&
    ![0, 4, 6, 100].includes(rec.status) &&
    rec.usedBookingId !== null &&
    rec.usedBookingId !== ownBookingId
  )
}

export const splitAwbs = (text: string) =>
  text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)

export type BookingDraft = Omit<
  Booking,
  | 'id'
  | 'agentId'
  | 'bookingGroup'
  | 'dateCreated'
  | 'timeCreated'
  | 'deleted'
  | 'legs'
> & { legs: FlightLeg[] }

export function emptyDraft(f: FlightSegment | null): BookingDraft {
  return {
    awbNbrs: [],
    customerName: '',
    pic: '',
    itemDetails: '',
    itemDescription: '',
    bookingTypeId: 1,
    priorityId: 1,
    qty: 0,
    weight: 0,
    volume: 0,
    estPag: 0,
    pivotWeight: PIVOT_WEIGHT,
    dims: [],
    startStn: f?.stnStart ?? '',
    viaStn: '',
    endStn: f?.stnEnd ?? '',
    fltNbr1: f?.fltNbr ?? '',
    fltDate1: f?.startDate ?? '',
    fltNbr2: '',
    fltDate2: '',
    legs: f
      ? [legOfSegment(f)]
      : [{ fltNbr: '', fltDate: '', from: '', to: '' }],
    inwardFltNbr: '',
    inwardFltDate: '',
    outwardFltNbr: '',
    outwardFltDate: '',
    instructionsToGH: '',
    otherInstructions: '',
    attributes: emptyAttributes(),
    statusId: 1,
    statusRemarks: '',
    rates: {
      currencyId: f?.stnStart === 'SIN' ? 3 : 1,
      volumeWgt: 0,
      chargeableWgt: 0,
      rate: 0,
      fsc: 0,
      dgFee: 0,
      awbFee: 0,
      otherFee: 0,
      priority: 0,
      chargesRemarks: '',
      estimatedRevenue: 0,
    },
  }
}

export const todaySked = () => formatSkedDate(new Date())

export const kgToTonnes = (kg: number) => (kg / 1000).toFixed(1)
