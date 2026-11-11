import { addDays, format, startOfDay } from 'date-fns'
import { Faker, en } from '@faker-js/faker'
import {
  formatSkedDate,
  getSegmentsByDate,
  getPeriodStarts,
  getSegmentsByPeriod,
  getLatestVersion,
} from '@/features/flight-sked/data/flight-segments'
import { type FlightSegment } from '@/features/flight-sked/data/schema'
import { makeAwb } from './awb'
import { calculatePag, calculateRevenue } from './calc'
import {
  type BookingStatusId,
  bookingTypes,
  cargoAttributes,
  departments,
  documentTypes,
  emptyAttributes,
  PIVOT_WEIGHT,
  priorities,
} from './constants'
import {
  type Allotment,
  allotmentKey,
  type AwbRecord,
  type AwbStatusEntry,
  type Booking,
  type Dimension,
  type Partner,
  type Staff,
} from './schema'

/**
 * Faker stand-in for the Commercial tables (BRDetails, CustomerCompanies,
 * AWBNbrs, FlightSegmentsPAGAllotments, AWBStatusHistory). Seeded, so a
 * reload yields the same data. Mutations live in the zustand store.
 */

const f = new Faker({ locale: [en] })
f.seed(585)

const DATE = 'dd-MMM-yy'
const ISO = 'yyyy-MM-dd'

/** Signed-in user (Session values in the legacy app). */
export const currentUser = {
  agentId: 7,
  loginId: 'demo.user',
  name: 'Demo User',
  /** Session("BookingGroup") — 3 = MYIndo */
  bookingGroup: 3,
  /** Session("idDepartment") */
  departmentId: 1,
  /** Legacy hard-coded super user (AgentID = 2) sees every group. */
  isSuperUser: false,
  /** Session flags */
  fCommercialR: 1,
  fCommercialRW: 1,
  fCommercialRevenue: 1,
  fCommercialAllotment: 1,
}

export const staff: Staff[] = [
  { id: 2, loginId: 'admin', name: 'System Admin', bookingGroup: 3 },
  { id: 4, loginId: 'aae.sales', name: 'Rina Kartika', bookingGroup: 1 },
  { id: 5, loginId: 'aac.sales', name: 'Budi Santoso', bookingGroup: 2 },
  { id: 6, loginId: 'myi.cargo', name: 'Siti Rahma', bookingGroup: 3 },
  { id: 7, loginId: 'demo.user', name: 'Demo User', bookingGroup: 3 },
  { id: 8, loginId: 'myg.ops', name: 'Andre Wijaya', bookingGroup: 4 },
  { id: 9, loginId: 'myj.sales', name: 'Dewi Lestari', bookingGroup: 5 },
]
export const staffById = (id: number) => staff.find((s) => s.id === id)

/** Flights (kind = flight) of the published schedule for a date. */
export function getFlightsByDate(date: Date): FlightSegment[] {
  return getSegmentsByDate(date).filter((s) => s.kind === 'flight')
}

/** Flights of one tail for a period (Allotments / Post Revenue). */
export function getFlightsByPeriod(periodStart: string): FlightSegment[] {
  return getSegmentsByPeriod(periodStart, getLatestVersion(periodStart)).filter(
    (s) => s.kind === 'flight'
  )
}

export { getPeriodStarts, formatSkedDate }

// ---------------------------------------------------------------- partners
const cities = [
  'Jakarta',
  'Surabaya',
  'Medan',
  'Batam',
  'Denpasar',
  'Makassar',
  'Balikpapan',
  'Singapore',
  'Hong Kong',
]

function makeDocuments(departmentId: number): Partner['documents'] {
  const today = startOfDay(new Date())
  return Array.from({ length: f.number.int({ min: 0, max: 4 }) }, () => {
    const openEnded = f.datatype.boolean(0.15)
    const issue = addDays(today, -f.number.int({ min: 30, max: 900 }))
    // spread expiries: some expired, some expiring within 30 days, most active
    const expiry = addDays(today, f.number.int({ min: -60, max: 400 }))
    return {
      id: f.string.uuid(),
      documentType: f.helpers.arrayElement(documentTypes),
      documentNumber: `${f.string.alpha({ length: 3, casing: 'upper' })}/${f.string.numeric(6)}/${format(issue, 'yyyy')}`,
      createdAt: format(issue, ISO),
      issueDate: format(issue, ISO),
      expiryDate: openEnded ? null : format(expiry, ISO),
      openEnded,
      hasFile: f.datatype.boolean(0.8),
      departmentId: f.helpers.arrayElement([departmentId, 3]),
    }
  })
}

export const initialPartners: Partner[] = Array.from({ length: 48 }, (_, i) => {
  const name = f.company.name()
  const departmentId = f.helpers.weightedArrayElement([
    { weight: 6, value: 1 },
    { weight: 2, value: 2 },
    { weight: 1, value: 3 },
    { weight: 1, value: 4 },
  ])
  return {
    id: 1000 + i,
    companyName: name.toUpperCase(),
    bookingName: name.split(/[\s,-]/)[0].toUpperCase(),
    city: f.helpers.arrayElement(cities),
    pic: f.person.fullName(),
    phone: f.phone.number({ style: 'international' }),
    email: f.internet.email({ firstName: name.split(' ')[0] }).toLowerCase(),
    agentType: f.helpers.weightedArrayElement([
      { weight: 7, value: 1 },
      { weight: 2, value: 2 },
      { weight: 1, value: 3 },
    ]),
    remarks: f.datatype.boolean(0.3) ? f.lorem.sentence() : '',
    departmentId,
    deleted: false,
    documents: makeDocuments(departmentId),
  }
})

export const departmentName = (id: number) =>
  departments.find((d) => d.id === id)?.name ?? '-'

// ---------------------------------------------------------------- AWBs
let serial = 1_234_500
const today = startOfDay(new Date())
const agents = initialPartners.filter((p) => p.agentType === 1)

export const initialAwbs: AwbRecord[] = []

function newAwb(partner: Partner | null, status: number): AwbRecord {
  const rec: AwbRecord = {
    awb: makeAwb(serial++),
    dateGenerated: format(
      addDays(today, -f.number.int({ min: 20, max: 120 })),
      DATE
    ),
    assigned: partner !== null,
    companyId: partner?.id ?? null,
    companyName: partner?.companyName ?? '',
    status,
    usedBookingId: null,
    updatedBy: 'System Admin',
  }
  initialAwbs.push(rec)
  return rec
}

// a free pool + a stock of unused AWBs for most agents
for (let i = 0; i < 40; i++) newAwb(null, 0)
for (const a of agents)
  for (let i = 0; i < f.number.int({ min: 0, max: 12 }); i++) newAwb(a, 100)

// ---------------------------------------------------------------- bookings
const items = [
  'Garments',
  'Electronics',
  'Spare Parts',
  'Seafood',
  'Documents',
  'Pharmaceuticals',
  'Fresh Fruit',
  'Machinery',
  'E-commerce Parcels',
  'Live Crabs',
]

function makeDims(): Dimension[] {
  return Array.from({ length: f.number.int({ min: 0, max: 3 }) }, () => ({
    id: f.string.nanoid(6),
    qty: f.number.int({ min: 1, max: 20 }),
    l: f.number.int({ min: 30, max: 120 }),
    w: f.number.int({ min: 30, max: 100 }),
    h: f.number.int({ min: 20, max: 100 }),
  }))
}

let bookingId = 50_000

function makeBooking(
  seg: { fltNbr: string; startDate: string; stnStart: string; stnEnd: string },
  extra?: Partial<Booking>
): Booking {
  const group = f.helpers.weightedArrayElement([
    { weight: 2, value: 1 },
    { weight: 2, value: 2 },
    { weight: 5, value: 3 },
    { weight: 1, value: 4 },
    { weight: 1, value: 5 },
  ])
  const agent = f.helpers.arrayElement(
    staff.filter((s) => s.bookingGroup === group)
  )
  const customer = f.helpers.arrayElement(agents)
  const dims = makeDims()
  const qty = dims.length
    ? dims.reduce((s, d) => s + d.qty, 0)
    : f.number.int({ min: 1, max: 40 })
  const weight = f.number.int({ min: 50, max: 3200 })
  const calc = calculatePag({
    dims,
    volume: f.number.float({ min: 0.2, max: 12, fractionDigits: 2 }),
    weight,
    pivotWeight: PIVOT_WEIGHT,
    currentPag: 0,
  })
  const attributes = emptyAttributes()
  for (const a of f.helpers.arrayElements(cargoAttributes, { min: 0, max: 2 }))
    attributes[a.key] = true
  if (!Object.values(attributes).some(Boolean)) attributes.generalCargo = true

  const rate = f.number.float({ min: 0.6, max: 2.4, fractionDigits: 2 })
  const fsc = f.number.float({ min: 0.1, max: 0.4, fractionDigits: 2 })
  const awbFee = f.helpers.arrayElement([0, 10, 15])
  const dgFee = attributes.dangerousGoods ? 50 : 0
  const rates = {
    currencyId: seg.stnStart === 'SIN' ? 3 : 1,
    volumeWgt: calc.volumeWgt,
    chargeableWgt: calc.chargeableWgt,
    rate,
    fsc,
    dgFee,
    awbFee,
    otherFee: 0,
    priority: 0,
    chargesRemarks: '',
    estimatedRevenue: 0,
  }
  rates.estimatedRevenue = calculateRevenue(rates)

  // AWB: take one of the customer's unused stock, or generate one
  const stock = initialAwbs.find(
    (r) => r.companyId === customer.id && r.status === 100
  )
  const awbRec = stock ?? newAwb(customer, 100)
  const id = ++bookingId
  const statusId: BookingStatusId = f.datatype.boolean(0.7) ? 3 : 1
  awbRec.status = statusId
  awbRec.usedBookingId = id

  return {
    id,
    agentId: agent.id,
    bookingGroup: group,
    awbNbrs: [awbRec.awb],
    customerName: customer.companyName,
    pic: f.person.firstName(),
    itemDetails: f.helpers.arrayElement(items),
    itemDescription: f.datatype.boolean(0.4)
      ? f.commerce.productDescription().slice(0, 120)
      : '',
    bookingTypeId: f.helpers.arrayElement(bookingTypes).id,
    priorityId: f.helpers.arrayElement(priorities).id,
    qty,
    weight,
    volume: calc.volume,
    estPag: calc.pag,
    pivotWeight: PIVOT_WEIGHT,
    dims,
    startStn: seg.stnStart,
    viaStn: '',
    endStn: seg.stnEnd,
    fltNbr1: seg.fltNbr,
    fltDate1: seg.startDate,
    fltNbr2: '',
    fltDate2: '',
    inwardFltNbr: '',
    inwardFltDate: '',
    outwardFltNbr: '',
    outwardFltDate: '',
    instructionsToGH: f.datatype.boolean(0.2) ? 'Handle with care' : '',
    otherInstructions: cargoAttributes
      .filter((a) => attributes[a.key])
      .map((a) => a.phrase)
      .join(' '),
    attributes,
    statusId,
    statusRemarks: '',
    rates,
    dateCreated: format(
      addDays(today, -f.number.int({ min: 1, max: 20 })),
      DATE
    ),
    timeCreated: format(f.date.recent(), 'HH:mm'),
    deleted: false,
    ...extra,
  }
}

export const BOOKING_WINDOW_DAYS = 14

export const initialBookings: Booking[] = []
for (let d = -BOOKING_WINDOW_DAYS; d <= BOOKING_WINDOW_DAYS; d++) {
  for (const seg of getFlightsByDate(addDays(today, d))) {
    const n = f.helpers.weightedArrayElement([
      { weight: 2, value: 0 },
      { weight: 3, value: 1 },
      { weight: 3, value: 2 },
      { weight: 2, value: 3 },
      { weight: 1, value: 4 },
    ])
    for (let i = 0; i < n; i++) initialBookings.push(makeBooking(seg))
  }
}

// orphan bookings: flight number/date not present in the published schedule
for (let i = 0; i < 9; i++) {
  const date = formatSkedDate(addDays(today, f.number.int({ min: -9, max: 6 })))
  initialBookings.push(
    makeBooking(
      {
        fltNbr: `2Y ${f.number.int({ min: 900, max: 989 })}`,
        startDate: date,
        stnStart: 'CGK',
        stnEnd: f.helpers.arrayElement(['SUB', 'KNO', 'BTH', 'DPS']),
      },
      f.datatype.boolean(0.4)
        ? {
            fltNbr2: `2Y ${f.number.int({ min: 600, max: 699 })}`,
            fltDate2: date,
            viaStn: 'SUB',
          }
        : undefined
    )
  )
}

// a few released AWBs (deleted bookings)
for (let i = 0; i < 6; i++) newAwb(f.helpers.arrayElement(agents), 6)

export const nextBookingId = () => ++bookingId
export const nextAwbSerial = () => serial++

// ---------------------------------------------------------------- allotments
export const initialAllotments: Allotment[] = []
for (const period of getPeriodStarts().slice(2, 7)) {
  for (const seg of getFlightsByPeriod(period)) {
    if (!f.datatype.boolean(0.55)) continue
    const max = seg.maxPAG || 8
    let left = max
    const take = (p: number) => {
      const n = Math.min(left, f.number.int({ min: 0, max: p }))
      left -= n
      return n
    }
    initialAllotments.push({
      key: allotmentKey(seg.fltNbr, seg.startDate, seg.stnStart),
      fltNbr: seg.fltNbr,
      fltDate: seg.startDate,
      stnStart: seg.stnStart,
      qty: { MYI: take(4), AAE: take(2), AAC: take(2), MYJ: take(1), MYG: 0 },
      remarks: f.datatype.boolean(0.2) ? 'Block space agreement' : '',
      plannedRevenue: f.number.int({ min: 2, max: 20 }) * 500,
      actualRevenue: f.datatype.boolean(0.4)
        ? f.number.int({ min: 2, max: 20 }) * 450
        : 0,
    })
  }
}

// ---------------------------------------------------------------- AWB history
let historyId = 0
export const initialAwbHistory: AwbStatusEntry[] = initialBookings
  .filter((b) => b.statusId === 3)
  .slice(0, 60)
  .flatMap((b) => {
    const steps = f.helpers.arrayElement([
      ['FOH'],
      ['FOH', 'RCS'],
      ['FOH', 'RCS', 'MAN', 'DEP'],
      ['FOH', 'RCS', 'MAN', 'DEP', 'RCF', 'NFD', 'DLV'],
    ])
    const ids: Record<string, number> = {
      FOH: 8,
      RCS: 11,
      MAN: 12,
      DEP: 17,
      RCF: 18,
      NFD: 21,
      DLV: 23,
    }
    return steps.map((code) => ({
      id: ++historyId,
      awb: b.awbNbrs[0],
      fsuId: ids[code],
      fsuCode: code,
      discrepancyCode: '',
      fltNbr: b.fltNbr1,
      fltDateTime: `${b.fltDate1} 08:00`,
      origin: b.startStn,
      destination: b.endStn,
      pcsWgt: `T${b.qty}K${b.weight}`,
      description: 'Received via FSU message',
      updatedOn: format(new Date(), 'dd-MMM-yy HH:mm:ss'),
      updatedBy: 'FSU',
    }))
  })
export const nextHistoryId = () => ++historyId
