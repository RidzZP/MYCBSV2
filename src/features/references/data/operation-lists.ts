import { format, subDays } from 'date-fns'
import { Faker, en } from '@faker-js/faker'
import { classicList, ngList, type OlValue } from './flt-ops-list'

/**
 * Mock of [ACOpListRoutes] (header) + [ACRegOpLists] (per-aircraft figures)
 * used by "New Operation Lists". Seeded from the published 2022 operating
 * list so the figures are realistic.
 */

export type OpListStatus =
  | 'Requested'
  | 'Waiting For Approval'
  | 'Approved'
  | 'Rejected'

export const opListStatuses: OpListStatus[] = [
  'Requested',
  'Waiting For Approval',
  'Approved',
  'Rejected',
]

/** Session("fOperationList"): 1 view only, 2 approve, 3 admin (edit). */
export type OpListAccess = 0 | 1 | 2 | 3

/** ACDetails1 (aircraft operated by the company). */
export type OpAircraft = {
  acReg: string
  typeName: string
  /** classic (737-300/-400) or ng (737-800) */
  aircraftType: 'classic' | 'ng'
}

export const opAircraft: OpAircraft[] = [
  { acReg: 'PK-MYB', typeName: 'B737-300', aircraftType: 'classic' },
  { acReg: 'PK-MYC', typeName: 'B737-300', aircraftType: 'classic' },
  { acReg: 'PK-MYD', typeName: 'B737-300', aircraftType: 'classic' },
  { acReg: 'PK-MYJ', typeName: 'B737-400', aircraftType: 'classic' },
  { acReg: 'PK-MYV', typeName: 'B737-400', aircraftType: 'classic' },
  { acReg: 'PK-MYI', typeName: 'B737-800', aircraftType: 'ng' },
  { acReg: 'PK-MGI', typeName: 'B737-800', aircraftType: 'ng' },
]

export type OpListDetail = {
  acReg: string
  tripFuel: number
  blockFuel: number
  grossPayload: number
  /** "Trip fuel changed from x To y, …" audit text */
  remarks: string
}

export type OpListRoute = {
  routeId: number
  depStation: string
  arrStation: string
  altStation: string
  /** nm */
  distance: number
  /** HH:mm */
  flightTime: string
  blockTime: string
  opRemarks: string
  /** last-change audit text ("distance changed 700 to 720, …") */
  remarks: string
  status: OpListStatus
  archived: boolean
  updatedAt: Date | null
  updatedBy: string
  approvedBy: string
  requestBy: string
  requestAt: Date | null
  details: OpListDetail[]
}

const f = new Faker({ locale: [en] })
f.seed(2022)

const staff = ['Andi Pratama', 'Rizky Hidayat', 'Maya Sari', 'Hendra Wijaya']
const num = (v: OlValue | undefined) => (typeof v === 'number' ? v : 0)

let routeId = 0
export const nextRouteId = () => ++routeId

function seedRoute(
  row: (typeof classicList)[number],
  regs: Record<string, [string, number]>,
  status: OpListStatus
): OpListRoute {
  const [dep, arr] = row.sector.split('-')
  const updatedAt = subDays(new Date(), f.number.int({ min: 1, max: 240 }))
  return {
    routeId: nextRouteId(),
    depStation: dep,
    arrStation: arr,
    altStation: row.alternate,
    distance: row.distance,
    flightTime: row.flightTime,
    blockTime: row.blockTime,
    opRemarks: f.datatype.boolean(0.25) ? 'Check NOTAM for runway works' : '',
    remarks: '',
    status,
    archived: false,
    updatedAt,
    updatedBy: f.helpers.arrayElement(staff),
    approvedBy: status === 'Approved' ? 'Chief Pilot' : '',
    requestBy: '',
    requestAt: null,
    details: opAircraft.map((ac) => {
      const src = regs[ac.acReg]
      if (!src)
        return {
          acReg: ac.acReg,
          tripFuel: 0,
          blockFuel: 0,
          grossPayload: 0,
          remarks: '',
        }
      const fig = row.figures[src[0]]
      return {
        acReg: ac.acReg,
        tripFuel: num(fig?.tripFuel),
        blockFuel: num(fig?.blockFuel),
        grossPayload: num(fig?.payload[src[1]]),
        remarks: '',
      }
    }),
  }
}

/** registration -> [fleet key, payload column] in the 2022 sheet */
const classicRegs: Record<string, [string, number]> = {
  'PK-MYB': ['b737-300', 0],
  'PK-MYD': ['b737-300', 1],
  'PK-MYC': ['b737-300', 2],
  'PK-MYJ': ['b737-400', 0],
  'PK-MYV': ['b737-400', 1],
}
const ngRegs: Record<string, [string, number]> = {
  'PK-MYI': ['b737-800', 0],
}

const statusPool: OpListStatus[] = [
  'Approved',
  'Approved',
  'Approved',
  'Waiting For Approval',
  'Rejected',
]

export const initialRoutes: OpListRoute[] = [
  ...f.helpers
    .arrayElements(classicList, 18)
    .map((r) => seedRoute(r, classicRegs, f.helpers.arrayElement(statusPool))),
  ...f.helpers
    .arrayElements(ngList, 10)
    .map((r) => seedRoute(r, ngRegs, f.helpers.arrayElement(statusPool))),
]

// a couple of archived versions and open requests
initialRoutes.slice(0, 3).forEach((r) => {
  initialRoutes.push({
    ...r,
    routeId: nextRouteId(),
    archived: true,
    status: 'Approved',
    updatedAt: subDays(r.updatedAt ?? new Date(), 365),
  })
})
for (const [dep, arr] of [
  ['CGK', 'DIL'],
  ['SUB', 'BWN'],
]) {
  initialRoutes.push({
    routeId: nextRouteId(),
    depStation: dep,
    arrStation: arr,
    altStation: '',
    distance: 0,
    flightTime: '',
    blockTime: '',
    opRemarks: '',
    remarks: '',
    status: 'Requested',
    archived: false,
    updatedAt: null,
    updatedBy: '',
    approvedBy: '',
    requestBy: f.helpers.arrayElement(staff),
    requestAt: subDays(new Date(), f.number.int({ min: 1, max: 10 })),
    details: [],
  })
}

/** "dd MMM yyyy HH:mm" (legacy formatted_request_at). */
export const fmtDateTime = (d: Date | null) =>
  d ? format(d, 'dd MMM yyyy HH:mm') : ''

/** Block time = flight time + 15 minutes (legacy txtFlightTime change). */
export function blockFromFlight(flightTime: string) {
  const m = /^(\d{2}):(\d{2})$/.exec(flightTime)
  if (!m) return ''
  let mins = Number(m[1]) * 60 + Number(m[2]) + 15
  mins %= 24 * 60
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`
}
