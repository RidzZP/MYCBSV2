import { type BookingStatusId, type CargoAttributes } from './constants'

/** StaffList (booking agents). */
export type Staff = {
  id: number
  loginId: string
  name: string
  /** StaffList.idGroup = BookingGroup 1..5 */
  bookingGroup: number
}

/** BkgDimDetails */
export type Dimension = {
  id: string
  qty: number
  /** cm */
  l: number
  w: number
  h: number
}

/** Cargo rates panel on a booking (PNRevenueRates). */
export type BookingRates = {
  currencyId: number
  volumeWgt: number
  chargeableWgt: number
  /** AirFreight $/kg */
  rate: number
  /** $/kg */
  fsc: number
  dgFee: number
  /** CCNFee */
  awbFee: number
  otherFee: number
  /** $/kg */
  priority: number
  chargesRemarks: string
  estimatedRevenue: number
}

/** One flown sector of a booking. */
export type FlightLeg = {
  fltNbr: string
  /** dd-MMM-yy */
  fltDate: string
  from: string
  to: string
}

/** BRDetails */
export type Booking = {
  id: number
  agentId: number
  bookingGroup: number
  /** BRDetails.AWBNbr holds several AWBs separated by new lines. */
  awbNbrs: string[]
  customerName: string
  pic: string
  itemDetails: string
  itemDescription: string
  bookingTypeId: number
  priorityId: number
  qty: number
  /** kg */
  weight: number
  /** cbm */
  volume: number
  estPag: number
  pivotWeight: number
  dims: Dimension[]
  startStn: string
  viaStn: string
  endStn: string
  fltNbr1: string
  /** dd-MMM-yy */
  fltDate1: string
  fltNbr2: string
  fltDate2: string
  /**
   * All sectors when the booking flies more than the legacy 2 legs.
   * fltNbr1/2, startStn/viaStn/endStn are kept in sync with legs[0..1]
   * for the other pages; use bookingLegs() to read.
   */
  legs?: FlightLeg[]
  inwardFltNbr: string
  inwardFltDate: string
  outwardFltNbr: string
  outwardFltDate: string
  instructionsToGH: string
  otherInstructions: string
  attributes: CargoAttributes
  statusId: BookingStatusId
  statusRemarks: string
  rates: BookingRates
  /** dd-MMM-yy */
  dateCreated: string
  timeCreated: string
  deleted: boolean
}

/** MandatoryDocuments (read-only here, maintained by Legal). */
export type PartnerDocument = {
  id: string
  documentType: string
  documentNumber: string
  /** yyyy-MM-dd */
  createdAt: string
  issueDate: string
  expiryDate: string | null
  openEnded: boolean
  hasFile: boolean
  departmentId: number
}

/** CustomerCompanies */
export type Partner = {
  id: number
  companyName: string
  bookingName: string
  city: string
  pic: string
  phone: string
  email: string
  /** 1 Agent, 2 Third Party, 3 Interline */
  agentType: number
  remarks: string
  departmentId: number
  deleted: boolean
  documents: PartnerDocument[]
}

/** AWBNbrs */
export type AwbRecord = {
  awb: string
  /** dd-MMM-yy */
  dateGenerated: string
  assigned: boolean
  companyId: number | null
  companyName: string
  /** iAWBProcessStatus: 0 free, 1/3 booked, 6 released, 100 blocked for company */
  status: number
  usedBookingId: number | null
  updatedBy: string
}

/** Per-airline PAG quantities in FlightSegmentsPAGAllotments. */
export type AllotmentQty = {
  AAE: number
  AAC: number
  MYI: number
  MYG: number
  MYJ: number
}

/** FlightSegmentsPAGAllotments, keyed by FltNbr + FltDate + StnStart. */
export type Allotment = {
  key: string
  fltNbr: string
  fltDate: string
  stnStart: string
  qty: AllotmentQty
  remarks: string
  plannedRevenue: number
  actualRevenue: number
}

/** ShpRevenueDetails */
export type ShipmentRevenue = {
  id: number
  bookingId: number | null
  awb: string
  startStn: string
  endStn: string
  agentId: number
  customerName: string
  billingRemarks: string
  qty: number
  grossWgt: number
  chargeableWgt: number
  currencyId: number
  rate: number
  fsc: number
  awbFee: number
  dgFee: number
  otherFee: number
  priority: number
  amount: number
  bookingGroup: number
  fltNbr: string
  fltDate: string
  deleted: boolean
}

/** AWBStatusHistory */
export type AwbStatusEntry = {
  id: number
  awb: string
  fsuId: number
  fsuCode: string
  discrepancyCode: string
  fltNbr: string
  fltDateTime: string
  origin: string
  destination: string
  pcsWgt: string
  description: string
  updatedOn: string
  updatedBy: string
}

export const allotmentKey = (fltNbr: string, fltDate: string, stn: string) =>
  `${fltNbr}|${fltDate}|${stn}`

/** Legs of a booking (explicit legs, else derived from fltNbr1/fltNbr2). */
export function bookingLegs(b: Booking): FlightLeg[] {
  if (b.legs?.length) return b.legs
  const legs: FlightLeg[] = [
    {
      fltNbr: b.fltNbr1,
      fltDate: b.fltDate1,
      from: b.startStn,
      to: b.fltNbr2 ? b.viaStn || b.endStn : b.endStn,
    },
  ]
  if (b.fltNbr2)
    legs.push({
      fltNbr: b.fltNbr2,
      fltDate: b.fltDate2,
      from: b.viaStn || b.startStn,
      to: b.endStn,
    })
  return legs
}

/** Writes legs back into the legacy BRDetails columns. */
export function applyLegs<T extends Partial<Booking>>(b: T, legs: FlightLeg[]) {
  const [l1, l2] = legs
  return {
    ...b,
    legs,
    fltNbr1: l1?.fltNbr ?? '',
    fltDate1: l1?.fltDate ?? '',
    fltNbr2: l2?.fltNbr ?? '',
    fltDate2: l2?.fltDate ?? '',
    startStn: l1?.from ?? '',
    viaStn:
      legs.length > 1
        ? legs
            .slice(1)
            .map((l) => l.from)
            .join('/')
        : '',
    endStn: legs[legs.length - 1]?.to ?? '',
  }
}
