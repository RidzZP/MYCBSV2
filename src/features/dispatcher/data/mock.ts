import { addDays, addMinutes, format } from 'date-fns'
import { Faker, en } from '@faker-js/faker'
import {
  getSourceFlights,
  ISO_DATE,
  parseLocal,
  segmentCrews,
  shiftMinutes,
  suggestPickupTimes,
  toLocal,
} from './logic'
import {
  crewKeyOf,
  type DailyReport,
  type Driver,
  type DriverUnitAssignment,
  type Pickup,
  type Schedule,
  type ScheduleCrew,
  type ScheduleFlight,
  type StaffMember,
  type Unit,
  type UnitType,
} from './types'

/**
 * Faker stand-in for the Transport* tables. Seeded so reloads are stable;
 * mutations live in the zustand store (./store.ts).
 */
const f = new Faker({ locale: [en] })
f.seed(7070)

export const currentDispatcher = { staffId: 7, name: 'Demo User' }

const phone = () => `628${f.string.numeric(9)}`

// ------------------------------------------------------------------ roster
const crewDesignations: [string, string, number][] = [
  ['Captain', 'C', 10],
  ['First Officer', 'F', 12],
  ['Engineer On Board', 'E', 6],
  ['Observer', 'O', 3],
  ['Extra Crew', 'X', 5],
]
let staffId = 300
export const roster: StaffMember[] = [
  ...crewDesignations.flatMap(([designation, prefix, n]) =>
    Array.from({ length: n }, (_, i) => ({
      staffId: ++staffId,
      name: f.person.fullName().toUpperCase(),
      crewCode: `${prefix}${String(i + 1).padStart(2, '0')}`,
      designation,
      whatsApp: phone(),
      isCrew: true,
    }))
  ),
  ...[
    'Director',
    'Director',
    'GM Operations',
    'Finance Manager',
    'HR Manager',
    'Safety Manager',
    'Quality Manager',
    'IT Staff',
  ].map((designation) => ({
    staffId: ++staffId,
    name: f.person.fullName().toUpperCase(),
    crewCode: '',
    designation,
    whatsApp: phone(),
    isCrew: false,
  })),
]

// ------------------------------------------------------------------ units / drivers
const brands: [string, string, UnitType, number][] = [
  ['Toyota', 'Innova Zenix', 'CAR', 7],
  ['Toyota', 'Hiace Premio', 'VAN', 12],
  ['Isuzu', 'Elf Microbus', 'MINIBUS', 16],
  ['Mitsubishi', 'Xpander', 'CAR', 7],
  ['Daihatsu', 'Gran Max', 'VAN', 8],
]
export const initialUnits: Unit[] = Array.from({ length: 9 }, (_, i) => {
  const [brand, model, unitType, cap] = brands[i % brands.length]
  return {
    id: f.string.uuid(),
    unitCode: `UNIT-${String(i + 1).padStart(2, '0')}`,
    plateNumber: `B ${f.number.int({ min: 1000, max: 9999 })} ${f.string.alpha({ length: 3, casing: 'upper' })}`,
    unitType,
    brand,
    model,
    productionYear: f.number.int({ min: 2017, max: 2025 }),
    passengerCapacity: cap,
    ownershipType: i % 4 === 3 ? 'RENTAL' : 'COMPANY',
    status: i === 7 ? 'MAINTENANCE' : 'AVAILABLE',
    notes: i === 7 ? 'AC service' : '',
    isDeleted: false,
  }
})

const today = new Date()
export const initialDrivers: Driver[] = Array.from({ length: 10 }, (_, i) => {
  const name = f.person.fullName()
  const expiry =
    i === 3
      ? addDays(today, 12) // expiring soon
      : i === 6
        ? addDays(today, -5) // expired
        : addDays(today, f.number.int({ min: 90, max: 900 }))
  return {
    id: f.string.uuid(),
    staffId: 500 + i,
    driverName: name,
    driverCode: `DRV-${name
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 16)}`,
    whatsAppNumber: phone(),
    licenseNumber: f.string.numeric(12),
    licenseType: f.helpers.arrayElement(['A', 'B1', 'B1 Umum']),
    licenseExpiryDate: format(expiry, ISO_DATE),
    emergencyContact: phone(),
    isActive: i !== 9,
  }
})

export const initialAssignments: DriverUnitAssignment[] = initialDrivers
  .slice(0, 8)
  .map((d, i) => ({
    id: f.string.uuid(),
    driverId: d.id,
    unitId: initialUnits[i].id,
    effectiveFrom: toLocal(
      addDays(today, -f.number.int({ min: 20, max: 200 }))
    ),
    effectiveTo: null,
    notes: i === 0 ? 'Primary crew van' : '',
    assignedBy: 'System Admin',
  }))

// ------------------------------------------------------------------ schedules
const activeDrivers = initialDrivers.filter((d) => d.isActive)
const unitOf = (driverId: string) =>
  initialAssignments.find((a) => a.driverId === driverId)?.unitId ?? null
const homeAddress = () =>
  `${f.location.street()} No. ${f.number.int({ min: 1, max: 120 })}, ${f.helpers.arrayElement(['Tangerang', 'Jakarta Barat', 'Bekasi', 'Depok', 'Jakarta Selatan'])}`

let pickupSeq = 0
const nowStr = toLocal(today)

function makePickup(
  flights: ScheduleFlight[],
  crews: ScheduleCrew[],
  driver: Driver | null,
  mode: Pickup['mode'],
  past: boolean
): Pickup {
  const t = suggestPickupTimes(flights)
  const arriving = flights[0] && t.start === flights[0].arrivalAt
  return {
    id: `pk-${++pickupSeq}`,
    mode,
    driverId: mode === 'COMPANY' ? (driver?.id ?? null) : null,
    unitId: mode === 'COMPANY' && driver ? unitOf(driver.id) : null,
    pickupAt: t.start,
    finishAt: t.finish,
    pickupAddress: arriving ? 'Bandara Soekarno-Hatta T3' : homeAddress(),
    destinationAddress: arriving ? homeAddress() : 'Bandara Soekarno-Hatta T3',
    voucherReason: mode === 'GRAB' ? 'Internal driver is unavailable' : '',
    crewKeys: crews.map(crewKeyOf),
    status: past && t.finish < nowStr ? 'COMPLETED' : 'PLANNED',
  }
}

export const initialSchedules: Schedule[] = []
export const initialReports: DailyReport[] = []

const sourceAll = getSourceFlights(
  format(addDays(today, -12), ISO_DATE),
  format(addDays(today, 4), ISO_DATE)
)
const byDay = new Map<string, ScheduleFlight[]>()
for (const fl of sourceAll) {
  const day = fl.departureAt.slice(0, 10)
  if (!byDay.has(day)) byDay.set(day, [])
  byDay.get(day)!.push(fl)
}

let scheduleSeq = 0
for (const [day, flights] of byDay) {
  const cgk = flights.filter((x) => x.depStn === 'CGK' || x.arrStn === 'CGK')
  const picks = f.helpers.arrayElements(cgk, {
    min: 1,
    max: Math.min(3, cgk.length),
  })
  for (const first of picks) {
    const flightsOf = [{ ...first, sequence: 1 }]
    const crews = segmentCrews(first.key, roster)
    const past = first.departureAt < nowStr
    const isFuture = day > format(today, ISO_DATE)
    const status: Schedule['status'] = past
      ? f.datatype.boolean(0.95)
        ? 'COMPLETED'
        : 'READY'
      : isFuture && f.datatype.boolean(0.4)
        ? 'DRAFT'
        : 'READY'
    const roll = f.number.float()
    const mode: Pickup['mode'] =
      roll < 0.8 ? 'COMPANY' : roll < 0.92 ? 'GRAB' : 'SELF'
    const driver = f.helpers.arrayElement(activeDrivers)
    const pickups = [
      makePickup(flightsOf, crews, driver, mode, status !== 'DRAFT'),
    ]
    if (status === 'COMPLETED') pickups.forEach((p) => (p.status = 'COMPLETED'))
    const createdAt = toLocal(
      addMinutes(
        parseLocal(first.departureAt),
        -f.number.int({ min: 600, max: 4000 })
      )
    )
    const id = `sch-${++scheduleSeq}`
    initialSchedules.push({
      id,
      sourceKey: first.key,
      revisionNumber: 1,
      scheduleDate: day,
      status,
      flights: flightsOf,
      crews,
      pickups,
      createdAt,
      createdBy: 'Siti Rahma',
      updatedAt: null,
      updatedBy: null,
      deleted: false,
      deletedAt: null,
      deletedBy: null,
      history: [
        {
          at: createdAt,
          by: 'Siti Rahma',
          action: 'CREATED',
          summary: `Schedule created (${status})`,
        },
      ],
    })

    // daily report of the driver for past company pickups
    const p = pickups[0]
    if (
      mode === 'COMPANY' &&
      status !== 'DRAFT' &&
      p.finishAt < nowStr &&
      driver
    ) {
      const r = f.number.float()
      const reportStatus: DailyReport['status'] | null =
        status === 'COMPLETED'
          ? r < 0.55
            ? 'APPROVED'
            : r < 0.85
              ? 'SUBMITTED'
              : 'REJECTED'
          : r < 0.3
            ? 'DRAFT'
            : null
      if (reportStatus) {
        const inAt = shiftMinutes(p.pickupAt, -30)
        const late = f.datatype.boolean(0.2)
          ? f.number.int({ min: 20, max: 140 })
          : f.number.int({ min: -20, max: 10 })
        const outAt =
          reportStatus === 'DRAFT' ? null : shiftMinutes(p.finishAt, late)
        const kmStart = f.number.int({ min: 20000, max: 90000 })
        const trips = crews.map((c, i) => ({
          pickupId: p.id,
          tripName: c.name,
          departedAt: shiftMinutes(p.pickupAt, i * 15),
          arrivedAt: shiftMinutes(p.pickupAt, i * 15 + 12),
          kmStart: kmStart + i * 9,
          kmEnd: kmStart + i * 9 + 9,
          address: p.pickupAddress,
          remarks: '',
          fuel: i === 0 ? f.number.int({ min: 1, max: 4 }) * 50000 : 0,
          toll: i === 0 ? f.helpers.arrayElement([0, 18500, 26000]) : 0,
          parking: i === crews.length - 1 ? 10000 : 0,
          other: 0,
        }))
        initialReports.push({
          id: `rpt-${scheduleSeq}`,
          driverId: driver.id,
          scheduleId: id,
          unitId: p.unitId,
          reportDate: p.pickupAt.slice(0, 10),
          status: reportStatus,
          inAt,
          outAt,
          overtimeReason: late > 30 && outAt ? 'Flight delayed' : '',
          submittedAt: reportStatus === 'DRAFT' ? null : outAt,
          reviewedAt:
            reportStatus === 'APPROVED' || reportStatus === 'REJECTED'
              ? shiftMinutes(outAt!, 180)
              : null,
          reviewedBy:
            reportStatus === 'APPROVED' || reportStatus === 'REJECTED'
              ? 'Siti Rahma'
              : null,
          reviewNotes:
            reportStatus === 'REJECTED' ? 'Route 2 end KM does not match' : '',
          trips,
        })
        if (reportStatus !== 'DRAFT') p.status = 'COMPLETED'
        else p.status = 'PLANNED'
      } else if (status === 'READY') {
        p.status = 'PLANNED' // not checked out
      }
    }
  }
}

// event / extra crew schedules
function eventSchedule(
  type: 'MEDEX' | 'SIMULATOR' | 'STAFF',
  dayOffset: number,
  location: string
) {
  const day = format(addDays(today, dayOffset), ISO_DATE)
  const id = `sch-${++scheduleSeq}`
  const pickupAt = `${day}T07:00`
  const returnAt = `${day}T16:00`
  const flights: ScheduleFlight[] = [
    {
      key: `${id}-1`,
      sequence: 1,
      flightType: type,
      airline: '',
      legType: 'PICKUP',
      legLocation: location,
      flightNumber: '',
      aircraftReg: '',
      depStn: '',
      arrStn: '',
      departureAt: pickupAt,
      arrivalAt: '',
    },
    {
      key: `${id}-2`,
      sequence: 2,
      flightType: type,
      airline: '',
      legType: 'RETURN',
      legLocation: location,
      flightNumber: '',
      aircraftReg: '',
      depStn: '',
      arrStn: '',
      departureAt: returnAt,
      arrivalAt: '',
    },
  ]
  const people = f.helpers.arrayElements(
    roster.filter((r) => (type === 'STAFF' ? !r.isCrew : r.isCrew)),
    2
  )
  const prefix = type === 'STAFF' ? 'STF' : type === 'MEDEX' ? 'MDX' : 'SIM'
  const crews: ScheduleCrew[] = flights.flatMap((fl) =>
    people.map((m, i) => ({
      flightKey: fl.key,
      position: `${prefix}${i + 1}`,
      role: prefix,
      name: m.name,
      designation: m.designation,
      whatsApp: m.whatsApp,
      isExtra: false,
      salutation: i % 2 ? 'IBU' : 'BPK',
    }))
  )
  const driver = activeDrivers[(scheduleSeq * 3) % activeDrivers.length]
  const pickups = flights.map((fl) =>
    makePickup(
      [fl],
      crews.filter((c) => c.flightKey === fl.key),
      driver,
      'COMPANY',
      dayOffset < 0
    )
  )
  const createdAt = toLocal(addDays(parseLocal(pickupAt), -2))
  initialSchedules.push({
    id,
    sourceKey: id,
    revisionNumber: 1,
    scheduleDate: day,
    status: dayOffset < 0 ? 'COMPLETED' : 'READY',
    flights,
    crews,
    pickups,
    createdAt,
    createdBy: 'Siti Rahma',
    updatedAt: null,
    updatedBy: null,
    deleted: false,
    deletedAt: null,
    deletedBy: null,
    history: [
      {
        at: createdAt,
        by: 'Siti Rahma',
        action: 'CREATED',
        summary: 'Schedule created',
      },
    ],
  })
}
eventSchedule('MEDEX', -4, 'BALAI KESEHATAN PENERBANGAN')
eventSchedule('SIMULATOR', 2, 'NAMTC')
eventSchedule('STAFF', 1, 'KANTOR PUSAT')

// a commercial (extra crew) flight
{
  const day = format(addDays(today, 1), ISO_DATE)
  const id = `sch-${++scheduleSeq}`
  const fl: ScheduleFlight = {
    key: `${id}-1`,
    sequence: 1,
    flightType: 'COMMERCIAL',
    airline: 'Batik Air',
    legType: null,
    legLocation: '',
    flightNumber: 'ID6570',
    aircraftReg: '',
    depStn: 'CGK',
    arrStn: 'SUB',
    departureAt: `${day}T09:40`,
    arrivalAt: `${day}T11:10`,
  }
  const people = roster
    .filter((r) => r.designation === 'Extra Crew')
    .slice(0, 2)
  const crews: ScheduleCrew[] = people.map((m, i) => ({
    flightKey: fl.key,
    position: `EC${i + 1}`,
    role: 'EC',
    name: m.name,
    designation: m.designation,
    whatsApp: m.whatsApp,
    isExtra: true,
    salutation: '',
  }))
  const createdAt = toLocal(addDays(today, -1))
  initialSchedules.push({
    id,
    sourceKey: id,
    revisionNumber: 1,
    scheduleDate: day,
    status: 'DRAFT',
    flights: [fl],
    crews,
    pickups: [makePickup([fl], crews, null, 'GRAB', false)],
    createdAt,
    createdBy: 'Siti Rahma',
    updatedAt: null,
    updatedBy: null,
    deleted: false,
    deletedAt: null,
    deletedBy: null,
    history: [
      {
        at: createdAt,
        by: 'Siti Rahma',
        action: 'CREATED',
        summary: 'Schedule created (DRAFT)',
      },
    ],
  })
}

export const nextScheduleId = () => `sch-${++scheduleSeq}`
export const nextPickupId = () => `pk-${++pickupSeq}`
