import {
  addDays,
  addMinutes,
  differenceInCalendarDays,
  format,
  parse,
  startOfDay,
  startOfWeek,
} from 'date-fns'
import { Faker, en } from '@faker-js/faker'
import {
  bookingCustomers,
  BLOCKS_PER_ROW,
  DATE_FORMAT,
  nonFlightColor,
  nonFlightColors,
  segmentColors,
} from './constants'
import {
  type Aircraft,
  type FlightSegment,
  type PagUsage,
  type SegmentKind,
} from './schema'

/**
 * Faker-based stand-in for the [FlightSegments] / [ACActivities] tables.
 * Data is deterministic: the same tail + date + version always yields the
 * same schedule, so navigating back and forth stays consistent.
 */

export const aircraft: Aircraft[] = [
  { acReg: 'PK-MYB', acOrder: 1, maxPAG: 9 },
  { acReg: 'PK-MYC', acOrder: 2, maxPAG: 9 },
  { acReg: 'PK-MYD', acOrder: 3, maxPAG: 11 },
  { acReg: 'PK-MYE', acOrder: 4, maxPAG: 11 },
  { acReg: 'PK-MYF', acOrder: 5, maxPAG: 11 },
  { acReg: 'PK-MYI', acOrder: 6, maxPAG: 14 },
  { acReg: 'PK-MYJ', acOrder: 7, maxPAG: 14 },
  { acReg: 'PK-MYN', acOrder: 8, maxPAG: 0 }, // no MaxPAG configured -> default 8
]

/** UTC offset (hours) per station; local times are station-local. */
export const stations: Record<string, { utcOffset: number; gha: string[] }> = {
  CGK: { utcOffset: 7, gha: ['JAS', 'GAPURA'] },
  SUB: { utcOffset: 7, gha: ['GAPURA', 'JAS'] },
  KNO: { utcOffset: 7, gha: ['GAPURA'] },
  BTH: { utcOffset: 7, gha: ['GAPURA'] },
  PKU: { utcOffset: 7, gha: ['GAPURA'] },
  PNK: { utcOffset: 7, gha: ['GAPURA'] },
  BPN: { utcOffset: 8, gha: ['GAPURA', 'JAS'] },
  DPS: { utcOffset: 8, gha: ['JAS'] },
  UPG: { utcOffset: 8, gha: ['GAPURA'] },
  BDJ: { utcOffset: 8, gha: ['GAPURA'] },
  SIN: { utcOffset: 8, gha: ['SATS', 'DNATA'] },
  HKG: { utcOffset: 8, gha: ['HACTL'] },
}

/** Block time in minutes between CGK and an outstation. */
const blockTimes: Record<string, number> = {
  SUB: 90,
  KNO: 140,
  BTH: 100,
  PKU: 105,
  PNK: 95,
  BPN: 125,
  DPS: 115,
  UPG: 150,
  BDJ: 110,
  SIN: 110,
  HKG: 290,
}

const delayCodes = [
  { code: '11', remark: 'Late acceptance' },
  { code: '15', remark: 'Cargo loading' },
  { code: '41', remark: 'Aircraft defect' },
  { code: '63', remark: 'Late crew boarding' },
  { code: '81', remark: 'ATFM restriction' },
  { code: '93', remark: 'Aircraft rotation' },
]

const arrRemarks = ['On blocks', 'Parked bay 12', 'Parked remote', 'Offload OK']

const instructions = [
  '',
  '',
  '',
  'Crew to report 90 mins before STD',
  'Fuel tankering ex CGK',
  'DG shipment on first sector - NOTOC required',
  'Live animals on board - check temperature',
  'Night stop at outstation',
  'Engineer on board for MEL follow-up',
]

const BASE = 'CGK'

function hash(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function seeded(key: string): Faker {
  const f = new Faker({ locale: [en] })
  f.seed(hash(key))
  return f
}

export const formatSkedDate = (date: Date) => format(date, DATE_FORMAT)
export const parseSkedDate = (value: string) =>
  parse(value, DATE_FORMAT, new Date())

export const getPeriodStart = (date: Date) =>
  startOfWeek(date, { weekStartsOn: 1 })

const toHHmm = (date: Date) => format(date, 'HH:mm')

function emptyPag(): PagUsage {
  return { AAE: 0, AAC: 0, MYI: 0, MYG: 0, MYJ: 0 }
}

function randomPag(f: Faker, maxPAG: number): PagUsage {
  const pag = emptyPag()
  let remaining = maxPAG * f.number.float({ min: 0.2, max: 1 })
  for (const c of f.helpers.shuffle(bookingCustomers)) {
    if (remaining <= 0) break
    if (f.datatype.boolean({ probability: 0.45 })) continue
    const qty = Math.min(
      remaining,
      f.helpers.arrayElement([0.5, 1, 1.5, 2, 2.5, 3, 4])
    )
    pag[c.code] = Math.round(qty * 2) / 2
    remaining -= qty
  }
  return pag
}

function dominantColor(pag: PagUsage): string {
  const top = bookingCustomers
    .map((c) => ({ c, v: pag[c.code] }))
    .sort((a, b) => b.v - a.v)[0]
  return top && top.v > 0 ? top.c.color : segmentColors.normal
}

type BuildContext = {
  ac: Aircraft
  date: Date
  periodStart: Date
  versionNbr: string
}

function baseSegment(
  ctx: BuildContext,
  index: number,
  kind: SegmentKind,
  instruction: string
): FlightSegment {
  const { ac, date, periodStart, versionNbr } = ctx
  const dayOffset = differenceInCalendarDays(date, periodStart)
  const dateStr = formatSkedDate(date)
  return {
    id: `${ac.acReg}-${dateStr}-${versionNbr}-${index}`,
    tailNbr: ac.acReg,
    weekNbr: Number(format(periodStart, 'I')),
    dayNbr: `Day ${dayOffset + 1}`,
    versionNbr,
    periodStart: formatSkedDate(periodStart),
    periodEnd: formatSkedDate(addDays(periodStart, 6)),
    instructionOfTheDay: instruction,
    flightIndex: index,
    kind,
    fltNbr: '',
    startDate: dateStr,
    stnStart: '',
    timeStart: '',
    ghrStart: '',
    endDate: dateStr,
    stnEnd: '',
    timeEnd: '',
    ghrEnd: '',
    utcStartDate: dateStr,
    utcStartTime: '',
    utcEndDate: dateStr,
    utcEndTime: '',
    estFltTime: '',
    atd: '00:00',
    ata: '00:00',
    depDelayCode: '',
    depRemarks: '',
    arrRemarks: '',
    fltNbrBkClr: segmentColors.normal,
    timeBkClr: segmentColors.normal,
    maxPAG: ac.maxPAG,
    pag: emptyPag(),
    bookings: {
      normalWeight: 0,
      normalBookings: 0,
      interlineWeight: 0,
      interlineBookings: 0,
    },
  }
}

function buildDay(ctx: BuildContext, now: Date): FlightSegment[] {
  const f = seeded(
    `${ctx.ac.acReg}|${formatSkedDate(ctx.date)}|${ctx.versionNbr}`
  )
  const instruction = f.helpers.arrayElement(instructions)
  const roll = f.number.float({ min: 0, max: 1 })

  const segments: FlightSegment[] = []
  let index = 0

  /**
   * Non-flight rows as published from Draft Sked (MAINTENANCE / AOG /
   * WCA OWN / LAYOVER / TURNAROUND / nHR): the text is stored in FltNbr,
   * stations & GHA are empty and times are 00:00.
   */
  const pushNonFlight = (text: string) => {
    index += 1
    const color = nonFlightColor(text)
    const upper = text.toUpperCase()
    const kind: SegmentKind = upper.startsWith('MAINT')
      ? 'maint'
      : color === nonFlightColors.turnaround
        ? 'turnaround'
        : 'layover'
    segments.push({
      ...baseSegment(ctx, index, kind, instruction),
      fltNbr: text,
      timeStart: '00:00',
      timeEnd: '00:00',
      utcStartTime: '00:00',
      utcEndTime: '00:00',
      fltNbrBkClr: color,
      timeBkClr: color,
    })
  }
  /** Every aircraft-day row always has BLOCKS_PER_ROW blocks. */
  const fill = (text: string) => {
    while (segments.length < BLOCKS_PER_ROW) pushNonFlight(text)
  }

  if (roll < 0.07) {
    fill(
      f.helpers.arrayElement([
        `MAINTENANCE AT ${BASE}`,
        `MAINTENANCE A-CHECK AT ${BASE}`,
        `MAINTENANCE C-CHECK AT ${BASE}`,
      ])
    )
    return segments
  }
  if (roll < 0.1) {
    fill(f.helpers.arrayElement([`AOG AT ${BASE}`, `WCA OWN ${BASE}`]))
    return segments
  }
  if (roll < 0.14) {
    // legacy manually-entered "AVAIL" rows
    return Array.from({ length: BLOCKS_PER_ROW }, (_, i) => ({
      ...baseSegment(ctx, i + 1, 'avail', instruction),
      fltNbr: 'AVAIL',
      stnStart: BASE,
      stnEnd: BASE,
      fltNbrBkClr: segmentColors.avail,
      timeBkClr: segmentColors.avail,
    }))
  }
  if (roll < 0.22) {
    fill(`LAYOVER IN ${BASE}`)
    return segments
  }

  // Build a CGK-based rotation: CGK-X-CGK (optionally another X-CGK pair).
  // Sometimes the aircraft only flies out and lays over at the outstation.
  const layoverOut = f.datatype.boolean({ probability: 0.2 })
  const rotations = layoverOut ? 1 : f.number.int({ min: 1, max: 2 })
  const legs: [string, string][] = []
  for (let r = 0; r < rotations; r++) {
    const out = f.helpers.arrayElement(Object.keys(blockTimes))
    legs.push([BASE, out])
    if (!layoverOut) legs.push([out, BASE])
  }
  const turnaroundAfter = f.datatype.boolean({ probability: 0.15 })
    ? f.number.int({ min: 0, max: Math.max(0, legs.length - 2) })
    : -1

  const baseFlt = f.number.int({ min: 50, max: 449 }) * 2
  // first departure between 00:00 and 08:00 local CGK
  let localCgk = addMinutes(
    startOfDay(ctx.date),
    f.number.int({ min: 0, max: 32 }) * 15
  )

  legs.forEach(([from, to], i) => {
    index += 1
    const s = baseSegment(ctx, index, 'flight', instruction)
    const fromInfo = stations[from]
    const toInfo = stations[to]
    const block = blockTimes[from === BASE ? to : from]

    // localCgk is in CGK local (UTC+7); convert to station local times
    const depUtc = addMinutes(localCgk, -7 * 60)
    const arrUtc = addMinutes(depUtc, block)
    const depLocal = addMinutes(depUtc, fromInfo.utcOffset * 60)
    const arrLocal = addMinutes(arrUtc, toInfo.utcOffset * 60)

    const pag = randomPag(f, ctx.ac.maxPAG || 8)
    const color = dominantColor(pag)

    // Actuals only exist for departed flights
    let atd = '00:00'
    let ata = '00:00'
    let depDelayCode = ''
    let depRemarks = ''
    let arrRemarksValue = ''
    const nowUtc = addMinutes(now, now.getTimezoneOffset())
    if (depUtc < nowUtc) {
      const delayed = f.datatype.boolean({ probability: 0.3 })
      const delayMin = delayed
        ? f.number.int({ min: 16, max: 95 })
        : f.number.int({ min: -5, max: 10 })
      const atdDate = addMinutes(depUtc, delayMin)
      atd = toHHmm(atdDate)
      if (delayed) {
        const dc = f.helpers.arrayElement(delayCodes)
        depDelayCode = `${dc.code}/${String(Math.floor(delayMin / 60)).padStart(2, '0')}${String(delayMin % 60).padStart(2, '0')}`
        depRemarks = dc.remark
      }
      const ataDate = addMinutes(
        atdDate,
        block + f.number.int({ min: -8, max: 8 })
      )
      if (ataDate < nowUtc) {
        ata = toHHmm(ataDate)
        arrRemarksValue = f.helpers.arrayElement(arrRemarks)
      }
    }

    segments.push({
      ...s,
      fltNbr: `2Y ${baseFlt + i}`,
      stnStart: from,
      stnEnd: to,
      startDate: formatSkedDate(depLocal),
      timeStart: toHHmm(depLocal),
      endDate: formatSkedDate(arrLocal),
      timeEnd: toHHmm(arrLocal),
      ghrStart: f.helpers.arrayElement(fromInfo.gha),
      ghrEnd: f.helpers.arrayElement(toInfo.gha),
      utcStartDate: formatSkedDate(depUtc),
      utcStartTime: toHHmm(depUtc),
      utcEndDate: formatSkedDate(arrUtc),
      utcEndTime: toHHmm(arrUtc),
      estFltTime: `${String(Math.floor(block / 60)).padStart(2, '0')}:${String(block % 60).padStart(2, '0')}`,
      atd,
      ata,
      depDelayCode,
      depRemarks,
      arrRemarks: arrRemarksValue,
      fltNbrBkClr: color,
      timeBkClr: segmentColors.normal,
      pag,
      bookings: {
        normalWeight: f.number.int({ min: 0, max: 18000 }),
        normalBookings: f.number.int({ min: 0, max: 25 }),
        interlineWeight: f.number.int({ min: 0, max: 6000 }),
        interlineBookings: f.number.int({ min: 0, max: 8 }),
      },
    })

    // turnaround 45 - 120 mins
    const ground = f.number.int({ min: 3, max: 8 }) * 15
    localCgk = addMinutes(localCgk, block + ground)
    if (i === turnaroundAfter && legs.length > 1) {
      pushNonFlight(
        f.helpers.arrayElement([
          `${Math.max(1, Math.round(ground / 60))}HR TURNAROUND`,
          `TURNAROUND ${to}`,
        ])
      )
    }
  })

  // remaining slots are grey layover blocks at the last arrival station
  fill(`LAYOVER IN ${legs[legs.length - 1][1]}`)

  return segments
}

/* -------------------------------------------------------------------------- */
/*                                Query helpers                               */
/* -------------------------------------------------------------------------- */

/** Versions available for a period (newest first), like `TOP (n) VersionNbr`. */
export function getVersions(periodStart: string, top = 10): string[] {
  const f = seeded(`versions|${periodStart}`)
  const count = f.number.int({ min: 1, max: 5 })
  return Array.from({ length: count }, (_, i) =>
    String(count - i).padStart(2, '0')
  ).slice(0, top)
}

export function getLatestVersion(periodStart: string) {
  return getVersions(periodStart, 1)[0]
}

/** Distinct confirmed period starts, newest first (Monday-based weeks). */
export function getPeriodStarts(now = new Date()): string[] {
  const current = getPeriodStart(now)
  return Array.from({ length: 16 }, (_, i) =>
    formatSkedDate(addDays(current, (4 - i) * 7))
  )
}

const sortByAircraft = (a: FlightSegment, b: FlightSegment) => {
  const oa = aircraft.find((x) => x.acReg === a.tailNbr)?.acOrder ?? 99
  const ob = aircraft.find((x) => x.acReg === b.tailNbr)?.acOrder ?? 99
  return oa - ob
}

/** Confirmed (idSchdState = 4) segments of the latest version for a date. */
export function getSegmentsByDate(date: Date, now = new Date()) {
  const periodStart = getPeriodStart(date)
  const versionNbr = getLatestVersion(formatSkedDate(periodStart))
  return aircraft
    .flatMap((ac) =>
      buildDay({ ac, date: startOfDay(date), periodStart, versionNbr }, now)
    )
    .sort(sortByAircraft)
}

/** All segments for a period + version, ordered by ACOrder, DayNbr, index. */
export function getSegmentsByPeriod(
  periodStart: string,
  versionNbr: string,
  now = new Date()
) {
  const start = parseSkedDate(periodStart)
  return aircraft.flatMap((ac) =>
    Array.from({ length: 7 }, (_, d) =>
      buildDay(
        { ac, date: addDays(start, d), periodStart: start, versionNbr },
        now
      )
    ).flat()
  )
}

/** Group segments by tail (keeps ACOrder). */
export function groupByTail(
  segments: FlightSegment[],
  compare: (a: FlightSegment, b: FlightSegment) => number = (a, b) =>
    a.flightIndex - b.flightIndex
) {
  return groupByTailAndDay(segments).map((t) => ({
    tailNbr: t.tailNbr,
    segments: t.days.flatMap((d) => d.segments).sort(compare),
  }))
}

/** Group segments by tail (keeps ACOrder) and then by day. */
export function groupByTailAndDay(segments: FlightSegment[]) {
  const tails = new Map<string, Map<string, FlightSegment[]>>()
  for (const s of segments) {
    if (!tails.has(s.tailNbr)) tails.set(s.tailNbr, new Map())
    const days = tails.get(s.tailNbr)!
    if (!days.has(s.dayNbr)) days.set(s.dayNbr, [])
    days.get(s.dayNbr)!.push(s)
  }
  return Array.from(tails, ([tailNbr, days]) => ({
    tailNbr,
    days: Array.from(days, ([dayNbr, segs]) => ({
      dayNbr,
      segments: segs.sort((a, b) => a.flightIndex - b.flightIndex),
    })),
  }))
}
