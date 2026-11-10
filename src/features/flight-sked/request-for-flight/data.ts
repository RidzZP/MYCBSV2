import { subDays, format } from 'date-fns'
import { Faker, en } from '@faker-js/faker'

export const airlines = [{ value: '3Y', label: '3Y' }] as const

export const requestTypes = [
  'NEW CHARTER',
  'NEW ADHOC',
  'CANCEL FLIGHT',
  'CANCEL CHARTER',
] as const

export const requestStatuses = [
  'NEW',
  'PROCESSING',
  'APPROVED',
  'CANCELLED',
  'REJECTED',
  'SKED UPDATED',
  'CLOSED',
  'ARCHIVED',
] as const

export type RequestType = (typeof requestTypes)[number]
export type RequestStatus = (typeof requestStatuses)[number]

/** Mirrors [FltSegReqList]. */
export type FlightRequest = {
  id: number
  utcReqDate: string
  airlineCode: string
  customer: string
  description: string
  typeOfReq: RequestType
  routing: string
  prefDate: string
  blockTime: string
  prefAC: string
  tonnage: string
  estRevenue: string
  requestRemarks: string
  requestorId: number
  requestorName: string
  requestorEmail: string
  statusRemarks: string
  status: RequestStatus
}

/**
 * Access level from fRequestForFlightRW:
 * 0-1 read only, 2 edit/delete + archived toggle, 3 also sees revenue.
 */
export type RequestPermission = 0 | 1 | 2 | 3

export const currentUser = {
  id: 1,
  name: 'Current User',
  email: 'current.user@example.com',
  permission: 3 as RequestPermission,
}

export const statusStyles: Record<RequestStatus, string> = {
  NEW: 'bg-sky-100 text-sky-900 border-sky-300',
  PROCESSING: 'bg-amber-100 text-amber-900 border-amber-300',
  APPROVED: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  CANCELLED: 'bg-neutral-200 text-neutral-800 border-neutral-300',
  REJECTED: 'bg-red-100 text-red-900 border-red-300',
  'SKED UPDATED': 'bg-violet-100 text-violet-900 border-violet-300',
  CLOSED: 'bg-slate-200 text-slate-800 border-slate-300',
  ARCHIVED: 'bg-zinc-100 text-zinc-600 border-zinc-300',
}

const f = new Faker({ locale: [en] })
f.seed(20261110)

const stations = ['CGK', 'SUB', 'BPN', 'KNO', 'BTH', 'DPS', 'UPG', 'SIN', 'HKG']
const tails = [
  'PK-MYB',
  'PK-MYC',
  'PK-MYD',
  'PK-MYE',
  'PK-MYF',
  'PK-MYI',
  'ANY B737F',
]

export const initialRequests: FlightRequest[] = Array.from(
  { length: 28 },
  (_, i) => {
    const from = f.helpers.arrayElement(stations)
    const to = f.helpers.arrayElement(stations.filter((s) => s !== from))
    const requestor =
      i % 6 === 0
        ? {
            id: currentUser.id,
            name: currentUser.name,
            email: currentUser.email,
          }
        : {
            id: f.number.int({ min: 2, max: 50 }),
            name: f.person.fullName(),
            email: f.internet.email().toLowerCase(),
          }
    const status = f.helpers.weightedArrayElement([
      { value: 'NEW' as const, weight: 5 },
      { value: 'PROCESSING' as const, weight: 3 },
      { value: 'APPROVED' as const, weight: 2 },
      { value: 'SKED UPDATED' as const, weight: 2 },
      { value: 'REJECTED' as const, weight: 1 },
      { value: 'CANCELLED' as const, weight: 1 },
      { value: 'CLOSED' as const, weight: 2 },
      { value: 'ARCHIVED' as const, weight: 2 },
    ])
    const block = f.number.int({ min: 60, max: 300 })
    return {
      id: 1000 + i,
      utcReqDate: format(
        subDays(new Date(), f.number.int({ min: 0, max: 90 })),
        'dd-MMM-yy HH:mm'
      ),
      airlineCode: '3Y',
      customer: f.company.name(),
      description: f.helpers.arrayElement([
        'General cargo',
        'E-commerce',
        'Perishable (seafood)',
        'Mail & courier',
        'Dangerous goods (class 9)',
        'Project cargo',
      ]),
      typeOfReq: f.helpers.arrayElement(requestTypes),
      routing: `${from}-${to}${f.datatype.boolean() ? `-${from}` : ''}`,
      prefDate: format(
        f.date.soon({ days: 45 }),
        f.datatype.boolean() ? 'dd-MMM-yy' : 'EEE dd-MMM'
      ),
      blockTime: `${Math.floor(block / 60)}h${String(block % 60).padStart(2, '0')}`,
      prefAC: f.helpers.arrayElement(tails),
      tonnage: `${f.number.int({ min: 3, max: 20 })} T`,
      estRevenue: `USD${f.number.int({ min: 5, max: 80 })}k`,
      requestRemarks: f.helpers.arrayElement([
        '',
        'Customer needs confirmation by Friday',
        'Weekly for 4 weeks',
        'Night departure preferred',
        'Rate already agreed with commercial',
      ]),
      requestorId: requestor.id,
      requestorName: requestor.name,
      requestorEmail: requestor.email,
      statusRemarks:
        status === 'NEW'
          ? ''
          : f.helpers.arrayElement([
              'Checking slot availability',
              'Aircraft rotation OK',
              'Crew not available on requested date',
              'Added to sked version 03',
              'Closed by commercial',
            ]),
      status,
    }
  }
).sort((a, b) => b.id - a.id)
