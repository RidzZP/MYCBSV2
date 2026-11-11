import { addDays, format, parseISO } from 'date-fns'
import {
  durationText,
  isArrivalSector,
  ISO_DATE,
  minutesBetween,
  MIN_REST_MINUTES,
  sortCrews,
  timePart,
} from './logic'
import {
  crewKeyOf,
  type DailyReport,
  type Driver,
  type Schedule,
  type ScheduleFlight,
  type Unit,
} from './types'

/**
 * "Transport Control Sheet" (DispatcherDriverReport.aspx.vb BuildReport):
 * one row per crew, grouped by day / aircraft block / flight.
 */
export type ControlRow = {
  date: string
  block: string
  /** 0 aircraft, 1 EXTRA CREW, 2 MEDEX / SIMULATOR / STAFF */
  group: number
  route: string
  timing: string
  direction: 'PENJEMPUTAN' | 'PEMULANGAN'
  sortAt: string
  position: string
  crewName: string
  driver: string
  driverId: string | null
  isExtra: boolean
}

function flightInfo(f: ScheduleFlight) {
  if (f.legType) {
    const pickup = f.legType === 'PICKUP'
    return {
      route: f.legLocation || f.flightType,
      timing: `${pickup ? 'ETD' : 'ETA'} ${timePart(f.departureAt) || '-'} WIB`,
      isPickup: pickup,
      sortAt: f.departureAt,
    }
  }
  const isReturn = isArrivalSector(f.depStn, f.arrStn)
  const at = isReturn ? f.arrivalAt || f.departureAt : f.departureAt
  return {
    route: `${f.depStn || '-'}-${f.arrStn || '-'}`,
    timing: `${isReturn ? 'ETA' : 'ETD'} ${timePart(at) || '-'} LT`,
    isPickup: !isReturn,
    sortAt: at,
  }
}

export function buildControlRows(
  schedules: Schedule[],
  drivers: Driver[],
  units: Unit[],
  start: string,
  end: string
): ControlRow[] {
  const rows: ControlRow[] = []
  for (const s of schedules) {
    if (s.deleted) continue
    if (start && s.scheduleDate < start) continue
    if (end && s.scheduleDate > end) continue
    for (const f of s.flights) {
      const info = flightInfo(f)
      const group =
        f.flightType === 'FLIGHT' ? 0 : f.flightType === 'COMMERCIAL' ? 1 : 2
      const block =
        group === 0
          ? f.aircraftReg || '-'
          : group === 1
            ? 'EXTRA CREW'
            : f.flightType
      for (const c of sortCrews(s.crews.filter((c) => c.flightKey === f.key))) {
        const p = s.pickups.find(
          (x) => x.status !== 'CANCELLED' && x.crewKeys.includes(crewKeyOf(c))
        )
        let driver = ''
        if (p?.mode === 'GRAB') driver = 'GRAB (Voucher)'
        else if (p?.mode === 'SELF') driver = 'KS'
        else if (p?.mode === 'COMPANY') {
          const d = drivers.find((x) => x.id === p.driverId)
          const u = units.find((x) => x.id === p.unitId)
          driver = `${d?.driverName ?? '-'}${u ? ` (${u.plateNumber})` : ''}`
        }
        rows.push({
          date: s.scheduleDate,
          block,
          group,
          route: info.route,
          timing: info.timing,
          direction: info.isPickup ? 'PENJEMPUTAN' : 'PEMULANGAN',
          sortAt: info.sortAt,
          position: c.position,
          crewName: `${c.salutation ? `${c.salutation} ` : ''}${c.name}`,
          driver,
          driverId: p?.mode === 'COMPANY' ? p.driverId : null,
          isExtra: c.isExtra,
        })
      }
    }
  }
  // newest day first; inside a day: aircraft blocks, EXTRA CREW, events; then time
  return rows.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      a.group - b.group ||
      a.block.localeCompare(b.block) ||
      a.sortAt.localeCompare(b.sortAt)
  )
}

// ------------------------------------------------------------------ CSV
const csvCell = (v: string | number) => {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
export const toCsv = (rows: (string | number)[][]) =>
  rows.map((r) => r.map(csvCell).join(',')).join('\r\n')

export function downloadText(name: string, content: string, type = 'text/csv') {
  const blob = new Blob([content], { type: `${type};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

export const rangeTag = (start: string, end: string) =>
  `${start.replace(/-/g, '')}_${end.replace(/-/g, '')}`

/** Export Driver: the control sheet rows of the range (optionally per driver). */
export function controlSheetCsv(rows: ControlRow[]) {
  return toCsv([
    [
      'Tanggal',
      'Aircraft / Block',
      'Route',
      'Timing',
      'Arah',
      'Position',
      'Crew',
      'Driver / Transport',
      'Extra',
    ],
    ...[...rows]
      .reverse()
      .map((r) => [
        format(parseISO(r.date), 'dd MMM yyyy'),
        r.block,
        r.route,
        r.timing,
        r.direction,
        r.position,
        r.crewName,
        r.driver || '-',
        r.isExtra ? 'EXTRA' : '',
      ]),
  ])
}

/**
 * Export Rest Driver: per driver every day of the range — Jam Masuk / Jam
 * Pulang, Istirahat (check-in minus previous check-out; 6h after a day off)
 * and Total Jam Kerja. Rest < 6h and work > max duty are flagged.
 */
export function restDriverCsv(
  reports: DailyReport[],
  drivers: Driver[],
  start: string,
  end: string,
  maxDutyHours: number
) {
  const maxDuty = maxDutyHours * 60
  const out: (string | number)[][] = [
    [
      'Driver',
      'Tanggal',
      'Jam Masuk',
      'Jam Pulang',
      'Istirahat',
      'Total Jam Kerja',
      'Catatan',
    ],
  ]
  for (const d of drivers) {
    const mine = reports
      .filter((r) => r.driverId === d.id && r.inAt)
      .sort((a, b) => a.inAt!.localeCompare(b.inAt!))
    let shortRest = 0
    let overWork = 0
    let totalWork = 0
    for (
      let day = parseISO(start);
      day <= parseISO(end);
      day = addDays(day, 1)
    ) {
      const iso = format(day, ISO_DATE)
      const r = mine.find((x) => x.reportDate === iso)
      if (!r) {
        out.push([
          d.driverName,
          format(day, 'dd MMM yyyy'),
          '',
          '',
          '',
          '',
          'Libur',
        ])
        continue
      }
      const prev = mine
        .filter((x) => x.id !== r.id && x.outAt && x.outAt <= r.inAt!)
        .sort((a, b) => b.outAt!.localeCompare(a.outAt!))[0]
      const yesterday = format(addDays(day, -1), ISO_DATE)
      const rest =
        prev && prev.reportDate >= yesterday
          ? minutesBetween(prev.outAt!, r.inAt!)
          : MIN_REST_MINUTES
      const work = r.outAt ? minutesBetween(r.inAt!, r.outAt) : 0
      totalWork += work
      const notes: string[] = []
      if (rest < MIN_REST_MINUTES) {
        shortRest++
        notes.push('Istirahat < 6 jam')
      }
      if (work > maxDuty) {
        overWork++
        notes.push(`Kerja > ${durationText(maxDuty)}`)
      }
      out.push([
        d.driverName,
        format(day, 'dd MMM yyyy'),
        timePart(r.inAt!),
        r.outAt ? timePart(r.outAt) : '',
        durationText(rest),
        work ? durationText(work) : '',
        notes.join('; '),
      ])
    }
    out.push([
      d.driverName,
      'TOTAL',
      '',
      '',
      `${shortRest} hari < 6 jam`,
      durationText(totalWork),
      `${overWork} hari > ${durationText(maxDuty)}`,
    ])
  }
  return toCsv(out)
}
