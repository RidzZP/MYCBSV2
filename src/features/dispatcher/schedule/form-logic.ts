import { addHours } from 'date-fns'
import {
  driverBusyPeriods,
  durationText,
  licenseState,
  overlaps,
  parseLocal,
  timePart,
} from '../data/logic'
import {
  crewKeyOf,
  type DailyReport,
  type Driver,
  type Pickup,
  type Schedule,
  type ScheduleCrew,
  type ScheduleFlight,
  type TransportMode,
} from '../data/types'

/** A pickup being planned in the form (status is set on save). */
export type Plan = Omit<Pickup, 'status' | 'crewKeys'>

export type FormState = {
  flights: ScheduleFlight[]
  crews: ScheduleCrew[]
  plans: Plan[]
  /** crew key -> plan id */
  assign: Record<string, string>
  status: 'DRAFT' | 'READY'
}

export const emptyForm = (): FormState => ({
  flights: [],
  crews: [],
  plans: [],
  assign: {},
  status: 'DRAFT',
})

export function formFromSchedule(s: Schedule): FormState {
  const active = s.pickups.filter((p) => p.status !== 'CANCELLED')
  const assign: Record<string, string> = {}
  for (const p of active) for (const k of p.crewKeys) assign[k] = p.id
  return {
    flights: structuredClone(s.flights),
    crews: structuredClone(s.crews),
    plans: active.map(({ status: _s, crewKeys: _k, ...plan }) => plan),
    assign,
    status: s.status === 'READY' ? 'READY' : 'DRAFT',
  }
}

/** Event legs of one Medex / Simulator / Staff item share "<eventKey>:P|R". */
export const eventKeyOf = (f: ScheduleFlight) => f.key.split(':')[0]

/** Items count toward the 10-per-schedule limit (an event adds two legs). */
export const itemCount = (flights: ScheduleFlight[]) =>
  new Set(flights.map((f) => (f.legType ? eventKeyOf(f) : f.key))).size

export const needsManualCrew = (f: ScheduleFlight) => f.flightType !== 'FLIGHT'

export const crewsOf = (form: FormState, f: ScheduleFlight) =>
  form.crews.filter((c) => c.flightKey === f.key)

export function planLabel(p: Plan, drivers: Driver[]) {
  const time = `${timePart(p.pickupAt)}-${timePart(p.finishAt)}`
  if (p.mode === 'GRAB') return `Voucher · ${time}`
  if (p.mode === 'SELF') return `KS (own vehicle) · ${time}`
  const d = drivers.find((x) => x.id === p.driverId)
  return `${d?.driverName ?? 'Driver'} · ${time}`
}

/** Actual duty (checked-out reports) within the 24h before `at`, in minutes. */
export function dutyBefore(
  reports: DailyReport[],
  driverId: string,
  at: string
) {
  const end = parseLocal(at)
  const from = addHours(end, -24)
  let total = 0
  for (const r of reports) {
    if (r.driverId !== driverId || !r.inAt || !r.outAt) continue
    const a = parseLocal(r.inAt)
    const b = parseLocal(r.outAt)
    const s = a > from ? a : from
    const e = b < end ? b : end
    if (e > s) total += (e.getTime() - s.getTime()) / 60000
  }
  return Math.round(total)
}

export type DriverOption = {
  driver: Driver
  disabled: string
  warnings: string[]
}

/**
 * Driver options for a pickup: a driver already on this schedule is listed
 * but disabled; busy elsewhere / needs rest / license issues are warnings.
 */
export function driverOptions(input: {
  drivers: Driver[]
  plans: Plan[]
  planId: string | null
  start: string
  finish: string
  schedules: Schedule[]
  editingId: string | null
  reports: DailyReport[]
  maxDutyHours: number
}): DriverOption[] {
  const busy = driverBusyPeriods(input.schedules, input.editingId)
  return input.drivers
    .filter((d) => d.isActive)
    .map((driver) => {
      const usedHere = input.plans.some(
        (p) =>
          p.id !== input.planId &&
          p.mode === 'COMPANY' &&
          p.driverId === driver.id
      )
      const warnings: string[] = []
      if (
        !usedHere &&
        input.start &&
        input.finish &&
        input.finish > input.start
      ) {
        const hit = busy.find(
          (b) =>
            b.driverId === driver.id &&
            overlaps(input.start, input.finish, b.start, b.finish)
        )
        if (hit)
          warnings.push(
            `busy ${timePart(hit.start)}–${timePart(hit.finish)} on another schedule`
          )
      }
      if (input.start) {
        const duty = dutyBefore(input.reports, driver.id, input.start)
        if (duty > input.maxDutyHours * 60)
          warnings.push(`needs rest (${durationText(duty)} in 24h)`)
      }
      const lic = licenseState(driver)
      if (lic) warnings.push(lic.text.toLowerCase())
      return {
        driver,
        disabled: usedHere ? 'already has a pickup in this schedule' : '',
        warnings,
      }
    })
    .sort(
      (a, b) =>
        Number(!!a.disabled) - Number(!!b.disabled) ||
        a.warnings.length - b.warnings.length ||
        a.driver.driverName.localeCompare(b.driver.driverName)
    )
}

export function planError(
  p: Plan,
  opts: { hasUnit: boolean; usedElsewhere: boolean }
) {
  if (!p.pickupAt || !p.finishAt) return 'Fill in the pickup and finish time.'
  if (p.finishAt <= p.pickupAt) return 'Finish must be after Pickup.'
  if (p.mode === 'COMPANY') {
    if (!p.driverId || !opts.hasUnit)
      return 'Select a driver with an active unit, or use a voucher if no driver is free.'
    if (opts.usedElsewhere)
      return 'This driver is not available: already has a pickup in this schedule.'
  }
  if (p.mode === 'GRAB' && !p.voucherReason.trim())
    return 'Voucher Reason is required.'
  return ''
}

/** Final save validation (legacy saveSchedule). */
export function validateForm(form: FormState) {
  if (!form.flights.length)
    return 'Add at least one flight to the schedule (MY Indo flight, Extra Crew, Medex, Simulator or Staff Pickup).'
  const empty = form.flights.filter(
    (f) => needsManualCrew(f) && !crewsOf(form, f).length
  )
  if (empty.length)
    return `Crew is empty for ${Array.from(new Set(empty.map((f) => (f.legType ? f.legLocation : f.flightNumber)))).join(', ')}. Select crew manually before saving.`
  const unassigned = form.crews.filter((c) => !form.assign[crewKeyOf(c)])
  if (unassigned.length || !form.plans.length)
    return `Every crew member must be assigned to a Driver or Voucher before saving.${
      unassigned.length
        ? ` Not assigned yet: ${unassigned.map((c) => `${c.position} - ${c.name}`).join(', ')}.`
        : ''
    }`
  return ''
}

/** Drops plans no crew uses any more. */
export function prunePlans(form: FormState): FormState {
  const used = new Set(Object.values(form.assign))
  return { ...form, plans: form.plans.filter((p) => used.has(p.id)) }
}

export const modeOf = (value: string): TransportMode | null =>
  value === 'new:COMPANY'
    ? 'COMPANY'
    : value === 'new:GRAB'
      ? 'GRAB'
      : value === 'new:SELF'
        ? 'SELF'
        : null
