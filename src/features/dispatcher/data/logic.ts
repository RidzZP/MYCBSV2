import {
  addDays,
  addMinutes,
  differenceInMinutes,
  format,
  parseISO,
} from 'date-fns'
import {
  getSegmentsByDate,
  parseSkedDate,
} from '@/features/flight-sked/data/flight-segments'
import { type FlightSegment } from '@/features/flight-sked/data/schema'
import {
  type Driver,
  type DriverUnitAssignment,
  type Pickup,
  type Schedule,
  type ScheduleCrew,
  type ScheduleFlight,
  type StaffMember,
  type Unit,
} from './types'

/** Legacy constants (DispatcherSchedule.aspx.vb / DispatcherDriverMonitor.aspx.vb). */
export const MAX_FLIGHTS_PER_SCHEDULE = 10
export const DEFAULT_DESTINATION = 'CGK'
/** A flight is listed when it departs from or arrives at one of these. */
export const SERVICED_STATIONS = ['CGK', 'SRG', 'SUB', 'KNO', 'BPN', 'HLP']
export const MIN_MAX_DUTY_HOURS = 1
export const MAX_MAX_DUTY_HOURS = 24
export const DEFAULT_MAX_DUTY_HOURS = 14
export const LICENSE_WARNING_DAYS = 30
export const MONITOR_MAX_RANGE_DAYS = 93
export const SOURCE_MAX_RANGE_DAYS = 31
/** Rest shorter than this is highlighted on the Rest Driver export. */
export const MIN_REST_MINUTES = 6 * 60
export const SALUTATIONS = ['BPK', 'IBU'] as const
export const DEFAULT_VOUCHER_REASON = 'Internal driver is unavailable'

// ------------------------------------------------------------------ time
export const LOCAL = "yyyy-MM-dd'T'HH:mm"
export const ISO_DATE = 'yyyy-MM-dd'
export const toLocal = (d: Date) => format(d, LOCAL)
export const parseLocal = (s: string) => parseISO(s)
export const shiftMinutes = (s: string, minutes: number) =>
  s ? toLocal(addMinutes(parseLocal(s), minutes)) : ''
export const nowLocal = () => toLocal(new Date())
export const todayIso = () => format(new Date(), ISO_DATE)
export const datePart = (s: string) => s.slice(0, 10)
export const timePart = (s: string) => s.slice(11, 16)

export function overlaps(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
) {
  return aStart < bEnd && bStart < aEnd
}

export function durationText(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  if (!h) return `${m}m`
  return m ? `${h}h ${m}m` : `${h}h`
}

/** "Wed, 11 Nov 2026" */
export const longDay = (iso: string) =>
  iso ? format(parseISO(iso), 'EEE, dd MMM yyyy') : '-'
/** "11 Nov 14:30" */
export const shortDateTime = (s: string | null) =>
  s ? format(parseLocal(s), 'dd MMM HH:mm') : '-'

export const minutesBetween = (start: string, end: string) =>
  differenceInMinutes(parseLocal(end), parseLocal(start))

// ------------------------------------------------------------------ flights
/** Into a serviced station (CGK, SUB, ...) = crew is taken home (PEMULANGAN). */
export function isArrivalSector(dep: string, arr: string) {
  const d = dep.trim().toUpperCase()
  const a = arr.trim().toUpperCase()
  if (a === DEFAULT_DESTINATION) return d !== DEFAULT_DESTINATION
  return SERVICED_STATIONS.includes(a) && !SERVICED_STATIONS.includes(d)
}

export const segmentKey = (s: FlightSegment) =>
  `${s.fltNbr}|${s.startDate}|${s.stnStart}`

function segmentTime(date: string, time: string) {
  const d = parseSkedDate(date)
  const [h, m] = time.split(':').map(Number)
  d.setHours(h || 0, m || 0, 0, 0)
  return toLocal(d)
}

export function segmentToFlight(s: FlightSegment): ScheduleFlight {
  return {
    key: segmentKey(s),
    sequence: 0,
    flightType: 'FLIGHT',
    airline: 'MY Indo',
    legType: null,
    legLocation: '',
    flightNumber: s.fltNbr,
    aircraftReg: s.tailNbr,
    depStn: s.stnStart,
    arrStn: s.stnEnd,
    departureAt: segmentTime(s.startDate, s.timeStart),
    arrivalAt: segmentTime(s.endDate || s.startDate, s.timeEnd),
  }
}

/** Published MY Indo flights touching a serviced station, for a date range. */
export function getSourceFlights(startIso: string, endIso: string) {
  const out: ScheduleFlight[] = []
  let d = parseISO(startIso)
  const end = parseISO(endIso)
  while (d <= end) {
    for (const s of getSegmentsByDate(d)) {
      if (
        s.kind === 'flight' &&
        (SERVICED_STATIONS.includes(s.stnStart) ||
          SERVICED_STATIONS.includes(s.stnEnd))
      )
        out.push(segmentToFlight(s))
    }
    d = addDays(d, 1)
  }
  return out.sort((a, b) => a.departureAt.localeCompare(b.departureAt))
}

export const isEvent = (f: ScheduleFlight) => f.legType !== null

export function flightTitle(f: ScheduleFlight) {
  if (f.legType)
    return `${f.flightType === 'STAFF' ? 'Staff Pickup' : f.flightType === 'MEDEX' ? 'Medex' : 'Simulator'} ${f.legType === 'PICKUP' ? 'Antar' : 'Pulang'} · ${f.legLocation}`
  return `${f.flightNumber} ${f.depStn}-${f.arrStn}`
}

/** Station time the pickup is planned around: ETD when leaving, ETA when coming home. */
export function keyTimeOf(f: ScheduleFlight): {
  label: 'DEP' | 'ARR'
  value: string
} {
  if (f.legType) return { label: 'DEP', value: f.departureAt }
  return isArrivalSector(f.depStn, f.arrStn)
    ? { label: 'ARR', value: f.arrivalAt || f.departureAt }
    : { label: 'DEP', value: f.departureAt }
}

/** Departing: crew in 2h before departure. Arriving: be there on arrival. Event leg: at its time. */
export function suggestPickupTimes(flights: ScheduleFlight[]) {
  const first = [...flights].sort((a, b) =>
    keyTimeOf(a).value.localeCompare(keyTimeOf(b).value)
  )[0]
  if (!first) return { start: '', finish: '' }
  if (first.legType)
    return {
      start: first.departureAt,
      finish: shiftMinutes(first.departureAt, 60),
    }
  const t = keyTimeOf(first)
  return t.label === 'ARR'
    ? { start: t.value, finish: shiftMinutes(t.value, 90) }
    : { start: shiftMinutes(t.value, -120), finish: shiftMinutes(t.value, -30) }
}

const POSITION_ORDER = [
  'CPT1',
  'CPT2',
  'FO1',
  'FO2',
  'FOO',
  'EOB',
  'OBS',
  'EC1',
  'EC2',
  'EC3',
  'EC4',
]
export function positionRank(p: string) {
  const i = POSITION_ORDER.indexOf(p)
  return i < 0 ? 100 + Number(p.replace(/\D/g, '') || 0) : i
}
export const sortCrews = (crews: ScheduleCrew[]) =>
  [...crews].sort((a, b) => positionRank(a.position) - positionRank(b.position))

function hash(input: string) {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Flight crew of a MY Indo segment (ACActivities crew columns). */
export function segmentCrews(
  flightKey: string,
  roster: StaffMember[]
): ScheduleCrew[] {
  const h = hash(flightKey)
  const pick = (designation: string, salt: number) => {
    const list = roster.filter((r) => r.isCrew && r.designation === designation)
    return list[(h + salt * 7919) % list.length]
  }
  const slots: [string, string, string][] = [
    ['CPT1', 'CPT', 'Captain'],
    ['FO1', 'FO', 'First Officer'],
  ]
  if (h % 10 < 6) slots.push(['EOB', 'EOB', 'Engineer On Board'])
  if (h % 10 < 2) slots.push(['OBS', 'OBS', 'Observer'])
  if (h % 4 === 0) slots.push(['EC1', 'EC', 'Extra Crew'])
  return slots.map(([position, role, designation], i) => {
    const m = pick(designation, i + 1)
    return {
      flightKey,
      position,
      role,
      name: m.name,
      designation: m.designation,
      whatsApp: m.whatsApp,
      isExtra: role === 'EC',
      salutation: '',
    }
  })
}

// ------------------------------------------------------------------ drivers
export function activeUnitsOf(
  driverId: string,
  assignments: DriverUnitAssignment[],
  units: Unit[]
) {
  return assignments
    .filter((a) => a.driverId === driverId && a.effectiveTo === null)
    .map((a) => units.find((u) => u.id === a.unitId))
    .filter((u): u is Unit => !!u && !u.isDeleted)
}

/** Driver pickups of other (non-deleted) schedules, for the busy warning. */
export function driverBusyPeriods(
  schedules: Schedule[],
  excludeScheduleId: string | null
) {
  return schedules
    .filter((s) => !s.deleted && s.id !== excludeScheduleId)
    .flatMap((s) =>
      s.pickups
        .filter(
          (p) => p.mode === 'COMPANY' && p.status !== 'CANCELLED' && p.driverId
        )
        .map((p) => ({
          driverId: p.driverId!,
          start: p.pickupAt,
          finish: p.finishAt,
          scheduleId: s.id,
        }))
    )
}

export function licenseState(d: Driver) {
  if (!d.licenseExpiryDate) return null
  const days =
    differenceInMinutes(parseISO(d.licenseExpiryDate), new Date()) / 1440
  if (days < 0)
    return {
      level: 'danger' as const,
      text: `License expired ${format(parseISO(d.licenseExpiryDate), 'dd MMM yyyy')}`,
    }
  if (days <= LICENSE_WARNING_DAYS)
    return {
      level: 'warning' as const,
      text: `License expires ${format(parseISO(d.licenseExpiryDate), 'dd MMM yyyy')}`,
    }
  return null
}

/** WhatsApp normalisation used by SaveDriver: 10-15 digits, leading 0 -> 62. */
export function normalizePhone(value: string) {
  let digits = value.replace(/\D/g, '')
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`
  if (digits.startsWith('8')) digits = `62${digits}`
  return digits.length >= 10 && digits.length <= 15 ? digits : ''
}

/** DRV-NAME (max 20), with a number suffix when taken. */
export function generateDriverCode(name: string, taken: string[]) {
  const letters = name.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const base = `DRV-${letters.slice(0, 16)}`
  let candidate = base
  let suffix = 1
  const used = new Set(taken.map((t) => t.toUpperCase()))
  while (used.has(candidate)) {
    suffix++
    const tail = String(suffix)
    candidate =
      (base.length + tail.length > 20
        ? base.slice(0, 20 - tail.length)
        : base) + tail
  }
  return candidate
}

export const pickupLabel = (p: Pickup, drivers: Driver[], units: Unit[]) => {
  if (p.mode === 'GRAB') return 'Voucher'
  if (p.mode === 'SELF') return 'KS'
  const d = drivers.find((x) => x.id === p.driverId)
  const u = units.find((x) => x.id === p.unitId)
  return `${d?.driverName ?? '-'}${u ? ` (${u.plateNumber})` : ''}`
}
