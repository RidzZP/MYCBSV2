import { addDays, addHours, format, parseISO } from 'date-fns'
import {
  activeUnitsOf,
  durationText,
  licenseState,
  minutesBetween,
  parseLocal,
  toLocal,
} from './logic'
import {
  type DailyReport,
  type Driver,
  type DriverUnitAssignment,
  type Pickup,
  type ReportTrip,
  type Schedule,
  type Unit,
} from './types'

/**
 * Driver Monitor rules ported from DispatcherDriverMonitor.aspx.vb
 * (BuildDriver): duty status, rest rule, report state per schedule day.
 */

export type DriverStatus = 'ON_DUTY' | 'AVAILABLE' | 'INACTIVE'
export const driverStatusLabel: Record<DriverStatus, string> = {
  ON_DUTY: 'On Duty',
  AVAILABLE: 'Available',
  INACTIVE: 'Inactive',
}
const STATUS_ORDER: Record<DriverStatus, number> = {
  ON_DUTY: 0,
  AVAILABLE: 1,
  INACTIVE: 2,
}

export type TaskState = 'OVERDUE' | 'IN_PROGRESS' | 'UPCOMING'
export const taskStateLabel: Record<TaskState, string> = {
  OVERDUE: 'Waiting for check out',
  IN_PROGRESS: 'In progress',
  UPCOMING: 'Upcoming',
}

export type DayState =
  | 'COMPLETE'
  | 'APPROVED'
  | 'REJECTED'
  | 'DRAFT'
  | 'MISSING'
  | 'UPCOMING'
  | 'CANCELLED'
export const dayStateLabel: Record<DayState, string> = {
  COMPLETE: 'Waiting approval',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  DRAFT: 'Draft',
  MISSING: 'Missing',
  UPCOMING: 'Not due yet',
  CANCELLED: 'Schedule cancelled',
}

export type Alert = { text: string; level: 'danger' | 'warning' }

export type MonitorTask = {
  pickup: Pickup
  schedule: Schedule
  flights: string
  crewCount: number
}

export type MonitorDay = {
  date: string
  scheduleId: string
  tasks: MonitorTask[]
  state: DayState
  report: DailyReport | null
  notCheckedOutSince: string | null
  incomplete: boolean
  estimatedFinish: string
  overtimeMinutes: number
  restMinutes: number
  minutes: number | null
  km: number | null
  cost: number | null
  departedAt: string | null
}

export type MonitorRow = {
  driver: Driver
  units: Unit[]
  status: DriverStatus
  task: MonitorTask | null
  taskState: TaskState | null
  openTasks: number
  pendingCheckout: boolean
  checkoutOverdueSince: string | null
  needsRest: boolean
  restDuty: string
  alerts: Alert[]
  days: MonitorDay[]
  lastDeparted: string | null
  lastCheckout: string | null
  workingMinutes: number
  pickups: number
  km: number
  expected: number
  upcoming: number
  missing: number
  draft: number
}

const fmtDT = (s: string) => format(parseLocal(s), 'dd MMM HH:mm')

export const tripKm = (t: ReportTrip) => Math.max(0, t.kmEnd - t.kmStart)
export const tripCost = (t: ReportTrip) => t.fuel + t.toll + t.parking + t.other
export const reportKm = (r: DailyReport) =>
  r.trips.reduce((s, t) => s + tripKm(t), 0)
export const reportCost = (r: DailyReport) =>
  r.trips.reduce((s, t) => s + tripCost(t), 0)
export const reportMinutes = (r: DailyReport) =>
  r.inAt && r.outAt ? minutesBetween(r.inAt, r.outAt) : null

/** Minutes of attendance intervals that fall within [from, to]. */
function dutyWithin(intervals: [Date, Date][], from: Date, to: Date) {
  let total = 0
  for (const [a, b] of intervals) {
    const s = a > from ? a : from
    const e = b < to ? b : to
    if (e > s) total += (e.getTime() - s.getTime()) / 60000
  }
  return Math.round(total)
}

export function buildMonitor(input: {
  start: string
  end: string
  drivers: Driver[]
  units: Unit[]
  assignments: DriverUnitAssignment[]
  schedules: Schedule[]
  reports: DailyReport[]
  maxDutyHours: number
  now?: Date
}): MonitorRow[] {
  const now = input.now ?? new Date()
  const nowStr = toLocal(now)
  const todayStr = format(now, 'yyyy-MM-dd')
  const recent = format(addDays(now, -7), 'yyyy-MM-dd')
  const maxDuty = Math.round(input.maxDutyHours * 60)

  // published company pickups
  const tasks: (MonitorTask & { driverId: string })[] = input.schedules
    .filter(
      (s) => !s.deleted && (s.status === 'READY' || s.status === 'COMPLETED')
    )
    .flatMap((s) =>
      s.pickups
        .filter(
          (p) => p.mode === 'COMPANY' && p.driverId && p.status !== 'CANCELLED'
        )
        .map((p) => ({
          driverId: p.driverId!,
          pickup: p,
          schedule: s,
          crewCount: p.crewKeys.length,
          flights: Array.from(
            new Set(
              s.flights
                .filter((f) =>
                  p.crewKeys.some((k) => k.startsWith(`${f.key}|`))
                )
                .map((f) => (f.legType ? f.legLocation : f.flightNumber))
            )
          ).join(' / '),
        }))
    )
    .filter((t) => {
      const d = t.pickup.pickupAt.slice(0, 10)
      return (
        (d >= input.start && d <= input.end) ||
        (t.pickup.status === 'PLANNED' && d >= recent)
      )
    })

  return input.drivers
    .map((driver): MonitorRow => {
      const mine = tasks.filter((t) => t.driverId === driver.id)
      const reports = input.reports.filter((r) => r.driverId === driver.id)
      const alerts: Alert[] = []

      const open = mine
        .filter((t) => t.pickup.status === 'PLANNED')
        .sort((a, b) => a.pickup.pickupAt.localeCompare(b.pickup.pickupAt))
      const overdue = open.filter((t) => t.pickup.finishAt < nowStr)
      const status: DriverStatus = !driver.isActive
        ? 'INACTIVE'
        : open.length
          ? 'ON_DUTY'
          : 'AVAILABLE'
      if (overdue.length)
        alerts.push({
          level: 'warning',
          text: `Not checked out since ${fmtDT(overdue[0].pickup.finishAt)}`,
        })
      const task = open[0] ?? null
      const taskState: TaskState | null = task
        ? task.pickup.finishAt < nowStr
          ? 'OVERDUE'
          : task.pickup.pickupAt <= nowStr
            ? 'IN_PROGRESS'
            : 'UPCOMING'
        : null

      // rest rule: actual duty (checked-out reports) within the last 24h
      const intervals: [Date, Date][] = reports
        .filter((r) => r.inAt && r.outAt)
        .map((r) => [parseLocal(r.inAt!), parseLocal(r.outAt!)])
      const restNow = dutyWithin(intervals, addHours(now, -24), now)
      const needsRest = restNow > maxDuty
      if (needsRest)
        alerts.unshift({
          level: 'danger',
          text: `Needs rest: ${durationText(restNow)} on duty within 24h (max ${durationText(maxDuty)})`,
        })

      const lic = licenseState(driver)
      if (lic && driver.isActive)
        alerts.push({
          level: lic.level === 'danger' ? 'danger' : 'warning',
          text: lic.text,
        })

      // one day card per schedule (one report per schedule)
      const bySchedule = new Map<string, typeof mine>()
      for (const t of mine.filter((t) => {
        const d = t.pickup.pickupAt.slice(0, 10)
        return d >= input.start && d <= input.end
      })) {
        const list = bySchedule.get(t.schedule.id) ?? []
        list.push(t)
        bySchedule.set(t.schedule.id, list)
      }
      let expected = 0
      let upcoming = 0
      let missing = 0
      let draft = 0
      let restDays = 0
      const overtimeDays: [string, number][] = []
      const days: MonitorDay[] = [...bySchedule.entries()]
        .map(([scheduleId, group]) => {
          group.sort((a, b) =>
            a.pickup.pickupAt.localeCompare(b.pickup.pickupAt)
          )
          const date = group[0].pickup.pickupAt.slice(0, 10)
          const report =
            reports.find((r) => r.scheduleId === scheduleId) ?? null
          const isDue =
            date < todayStr ||
            group.every((t) => t.pickup.status === 'COMPLETED')
          let state: DayState
          if (report?.status === 'APPROVED') state = 'APPROVED'
          else if (report?.status === 'SUBMITTED') state = 'COMPLETE'
          else if (report?.status === 'REJECTED') state = 'REJECTED'
          else if (!isDue) state = 'UPCOMING'
          else if (report?.status === 'DRAFT') state = 'DRAFT'
          else state = 'MISSING'
          const notChecked = group
            .filter(
              (t) => t.pickup.status === 'PLANNED' && t.pickup.finishAt < nowStr
            )
            .sort((a, b) =>
              a.pickup.finishAt.localeCompare(b.pickup.finishAt)
            )[0]
          const incomplete =
            state === 'MISSING' || state === 'DRAFT' || state === 'REJECTED'
          expected++
          if (state === 'UPCOMING') upcoming++
          if (state === 'DRAFT' || state === 'REJECTED') draft++
          if (state === 'MISSING') missing++
          const finishes = group.map((t) => t.pickup.finishAt).sort()
          const estimatedFinish = finishes[finishes.length - 1]
          let overtime = 0
          if (report?.outAt) {
            overtime = Math.max(
              0,
              minutesBetween(estimatedFinish, report.outAt)
            )
            if (overtime > 0) overtimeDays.push([date, overtime])
          }
          let restMinutes = 0
          if (report?.inAt && report.outAt) {
            const out = parseLocal(report.outAt)
            restMinutes = dutyWithin(intervals, addHours(out, -24), out)
            if (restMinutes <= maxDuty) restMinutes = 0
            else restDays++
          }
          return {
            date,
            scheduleId,
            tasks: group,
            state,
            report,
            notCheckedOutSince: notChecked
              ? fmtDT(notChecked.pickup.finishAt)
              : null,
            incomplete,
            estimatedFinish,
            overtimeMinutes: overtime,
            restMinutes,
            minutes: report ? reportMinutes(report) : null,
            km: report ? reportKm(report) : null,
            cost: report ? reportCost(report) : null,
            departedAt:
              report?.trips.map((t) => t.departedAt).sort()[0] ?? null,
          }
        })
        .sort((a, b) =>
          b.tasks[0].pickup.pickupAt.localeCompare(a.tasks[0].pickup.pickupAt)
        )

      if (restDays > 0 && !needsRest)
        alerts.push({
          level: 'warning',
          text: `Exceeded ${durationText(maxDuty)} duty within 24h on ${restDays} day(s)`,
        })
      if (missing + draft > 0)
        alerts.push({
          level: 'warning',
          text: `${missing + draft} daily report(s) incomplete`,
        })
      if (overtimeDays.length) {
        const [d, m] = overtimeDays[0]
        alerts.push({
          level: 'warning',
          text: `Checked out ${durationText(m)} after estimate on ${format(parseISO(d), 'dd MMM')}${overtimeDays.length > 1 ? ` (+${overtimeDays.length - 1} more day(s))` : ''}`,
        })
      }

      // working hours / km only count submitted reports of the period
      const submitted = reports.filter(
        (r) =>
          r.status !== 'DRAFT' &&
          r.status !== 'REJECTED' &&
          r.reportDate >= input.start &&
          r.reportDate <= input.end
      )
      const latest =
        reports.find((r) => r.reportDate === todayStr) ??
        [...reports].sort((a, b) => b.reportDate.localeCompare(a.reportDate))[0]

      return {
        driver,
        units: activeUnitsOf(driver.id, input.assignments, input.units),
        status,
        task,
        taskState,
        openTasks: open.length,
        pendingCheckout: overdue.length > 0,
        checkoutOverdueSince: overdue.length
          ? fmtDT(overdue[0].pickup.finishAt)
          : null,
        needsRest,
        restDuty: durationText(restNow),
        alerts,
        days,
        lastDeparted: latest?.trips.map((t) => t.departedAt).sort()[0] ?? null,
        lastCheckout: latest?.outAt ?? null,
        workingMinutes: submitted.reduce(
          (s, r) => s + (reportMinutes(r) ?? 0),
          0
        ),
        pickups: mine.filter((t) => {
          const d = t.pickup.pickupAt.slice(0, 10)
          return d >= input.start && d <= input.end
        }).length,
        km: submitted.reduce((s, r) => s + reportKm(r), 0),
        expected,
        upcoming,
        missing,
        draft,
      }
    })
    .sort(
      (a, b) =>
        STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
        Number(b.needsRest) - Number(a.needsRest) ||
        Number(b.pendingCheckout) - Number(a.pendingCheckout) ||
        b.alerts.length - a.alerts.length ||
        a.driver.driverName.localeCompare(b.driver.driverName)
    )
}
