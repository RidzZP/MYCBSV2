import {
  addDays,
  addMinutes,
  format,
  getISOWeek,
  isValid,
  parse,
} from 'date-fns'
import { bookingCustomers, nonFlightColor } from '../data/constants'
import { stations } from '../data/flight-segments'

/**
 * Port of DraftSchedule.aspx.vb `GenerateBodyQueries` /
 * `ParseScheduleTextToTable`. Parses the schedule text format:
 *
 *   PK-MYB
 *   D1 / NOVEMBER 9, 2026
 *   1 2Y 100 CGK SUB 0715/0845 JAS/GAPURA RE: MYIndo LG:[3]
 *   2 MAINTENANCE AT CGK
 */

const aircraftPattern = /^\s*(PK|9M)-[A-Z0-9]+\s*$/gm
const dutyPattern =
  /^\s*(?<duty>D\d+)\s*\/\s*(?<month>[A-Z]+)\s+(?<day>\d{1,2}),\s*(?<year>\d{4})\s*$/gim
const flightPattern =
  /^\s*(?<lineNbr>\d+)\s+(?<fltNbr>(?:[A-Z0-9]+\s*\d+(?:-[A-Z]\d+)?|\d+\s+[A-Z]{2}\s+[A-Z0-9]+|PK\s+[A-Z0-9]+))\s+(?<stnStart>[A-Z]{3})\s+(?<stnEnd>[A-Z]{3})\s+(?<timeStart>\d{4})\/(?<timeEnd>\d{4})(?<plusDay>\s*\+1DAY)?\s+(?<rest>.*)$/gim
const nonFlightPattern =
  /^\s*(?<lineNbr>\d+)\s+(?<content>(MAINTENANCE.*|AOG.*|WCA OWN.*|LAYOVER.*|TURNAROUND.*|[0-9]+HR.*|[0-9]+MIN.*))$/gim

export type DraftSegment = {
  tailNbr: string
  dayNbr: string
  dutyDate: Date
  weekNbr: number
  flightIndex: number
  isFlight: boolean
  /** Flight number, or the instruction text for non-flight lines */
  title: string
  customer: string
  stnStart: string
  stnEnd: string
  timeStart: string
  timeEnd: string
  utcStart: string
  utcEnd: string
  utcStartDate: string
  utcEndDate: string
  blockTime: string
  ghrStart: string
  ghrEnd: string
  instructionAtOrigin: string
  fltNbrBkClr: string
  timeBkClr: string
}

export type ParseResult = {
  segments: DraftSegment[]
  dutyDates: Date[]
}

const tzOffset = (iata: string) => stations[iata.toUpperCase()]?.utcOffset ?? 0

const legendColor = (code: string) =>
  bookingCustomers.find((c) => String(c.legendCode) === code)?.color ?? ''

/** Duplicate flight numbers on the same tail/day get -A1, -A2 suffixes. */
function assignFlightNumbers(raw: string[]) {
  const norm = (v: string) =>
    v
      .trim()
      .replace(/-[A-Z]\d+$/i, '')
      .replace(/\s+/g, ' ')
      .toUpperCase()
  const counts = new Map<string, number>()
  raw.forEach((r) => counts.set(norm(r), (counts.get(norm(r)) ?? 0) + 1))
  const counters = new Map<string, number>()
  return raw.map((r) => {
    const value = r.trim()
    if (/-[A-Z]\d+$/i.test(value)) {
      const m = value.match(/^(?<base>.*?)-(?<suffix>[A-Z]\d+)$/i)!
      return `${m.groups!.base.trim().replace(/\s+/g, '-')}-${m.groups!.suffix}`
    }
    if ((counts.get(norm(r)) ?? 0) <= 1) return value.replace(/\s+/g, '-')
    const n = (counters.get(norm(r)) ?? 0) + 1
    counters.set(norm(r), n)
    return `${value.replace(/\s+/g, '-')}-A${n}`
  })
}

const hhmm = (d: Date) => format(d, 'HHmm')

function blocks(text: string, pattern: RegExp) {
  const matches = [...text.matchAll(pattern)]
  return matches.map((m, i) => {
    const start = m.index! + m[0].length
    const end = i + 1 < matches.length ? matches[i + 1].index! : text.length
    return { match: m, body: text.slice(start, end) }
  })
}

export function parseScheduleText(input: string): ParseResult {
  const text = input
    .replace(/[ \t\u00A0]+\r?$/gm, '')
    .replace(/[\u200B\uFEFF\u00AD]/g, '')
    .replace(/\r/g, '')

  const segments: DraftSegment[] = []
  const dutyDates: Date[] = []

  for (const ac of blocks(text, aircraftPattern)) {
    const tailNbr = ac.match[0].trim().toUpperCase()

    for (const duty of blocks(ac.body, dutyPattern)) {
      const g = duty.match.groups!
      const dutyDate = parse(
        `${g.day} ${g.month} ${g.year}`,
        'd MMMM yyyy',
        new Date()
      )
      if (!isValid(dutyDate)) continue
      dutyDates.push(dutyDate)
      const dayNbr = `Day ${g.duty.substring(1)}`
      const weekNbr = getISOWeek(dutyDate)
      const base = {
        tailNbr,
        dayNbr,
        dutyDate,
        weekNbr,
        customer: '',
        stnStart: '',
        stnEnd: '',
        timeStart: '',
        timeEnd: '',
        utcStart: '',
        utcEnd: '',
        utcStartDate: format(dutyDate, 'dd-MMM-yy'),
        utcEndDate: format(dutyDate, 'dd-MMM-yy'),
        blockTime: '',
        ghrStart: '',
        ghrEnd: '',
        instructionAtOrigin: '',
      }

      for (const m of duty.body.matchAll(nonFlightPattern)) {
        const content = m.groups!.content.trim()
        const color = nonFlightColor(content)
        segments.push({
          ...base,
          flightIndex: Number(m.groups!.lineNbr),
          isFlight: false,
          title: content,
          fltNbrBkClr: color,
          timeBkClr: color,
        })
      }

      const flights = [...duty.body.matchAll(flightPattern)]
      const fltNbrs = assignFlightNumbers(flights.map((m) => m.groups!.fltNbr))

      flights.forEach((m, i) => {
        const f = m.groups!
        const [beforeRe, ...afterRe] = f.rest.trim().split('RE:')
        let customer = afterRe.join('RE:').trim()
        let fltNbrBkClr = ''
        const lg = customer.match(/LG:\[(\d+)\]/i)
        if (lg) {
          fltNbrBkClr = legendColor(lg[1])
          customer = customer.replace(/LG:\[\d+\]/gi, '').trim()
        }
        const gh = beforeRe.trim().split('/')
        const [ghrStart, ghrEnd] =
          gh.length === 2 ? [gh[0].trim(), gh[1].trim()] : ['', '']

        const localDep = parse(f.timeStart, 'HHmm', dutyDate)
        const localArr = parse(f.timeEnd, 'HHmm', dutyDate)
        const utcDep = addMinutes(localDep, -tzOffset(f.stnStart) * 60)
        let utcArr = addMinutes(localArr, -tzOffset(f.stnEnd) * 60)
        if (utcArr < utcDep) utcArr = addDays(utcArr, 1)
        if (f.plusDay) utcArr = addDays(utcArr, 1)
        const minutes = Math.round((+utcArr - +utcDep) / 60000)

        segments.push({
          ...base,
          flightIndex: Number(f.lineNbr),
          isFlight: true,
          title: fltNbrs[i],
          customer,
          stnStart: f.stnStart.toUpperCase(),
          stnEnd: f.stnEnd.toUpperCase(),
          timeStart: `${f.timeStart.slice(0, 2)}:${f.timeStart.slice(2)}`,
          timeEnd: `${f.timeEnd.slice(0, 2)}:${f.timeEnd.slice(2)}`,
          utcStart: hhmm(utcDep),
          utcEnd: hhmm(utcArr),
          utcStartDate: format(utcDep, 'dd-MMM-yy'),
          utcEndDate: format(utcArr, 'dd-MMM-yy'),
          blockTime: `${String(Math.floor(minutes / 60)).padStart(2, '0')}${String(minutes % 60).padStart(2, '0')}`,
          ghrStart,
          ghrEnd,
          instructionAtOrigin: gh.length === 2 ? '' : beforeRe.trim(),
          fltNbrBkClr: fltNbrBkClr || '#FFFFFF',
          timeBkClr: '#FFFFFF',
        })
      })
    }
  }

  // keep tails in the order they appear in the text
  const tailOrder = [...new Set(segments.map((s) => s.tailNbr))]
  segments.sort(
    (a, b) =>
      tailOrder.indexOf(a.tailNbr) - tailOrder.indexOf(b.tailNbr) ||
      +a.dutyDate - +b.dutyDate ||
      a.flightIndex - b.flightIndex
  )

  return { segments, dutyDates }
}

export function getDutyDateRange(text: string) {
  const { dutyDates } = parseScheduleText(text)
  if (dutyDates.length === 0) return null
  const sorted = [...dutyDates].sort((a, b) => +a - +b)
  return { start: sorted[0], end: sorted[sorted.length - 1] }
}
