export type FltMovementLeg = {
  id: number
  fltNbr: string
  tailNbr: string
  date: string // e.g. "2026-11-10"
  legNbr: number
  depStn: string
  arrStn: string
  // Scheduled
  std: string // "00:45"
  sta: string // "03:35"
  // Actual Times (UTC)
  blockOff?: string
  takeOff?: string
  landing?: string
  blockOn?: string
  atd?: string
  ata?: string
  // Calculated Hours
  actualBlockHrs?: number // in hours or minutes
  actualFltHrs?: number
  depDelayHrs?: number // in minutes
  arrDelayHrs?: number // in minutes
  delayCode?: string
  delayReason?: string
  // Fuel (kg)
  blockFuel?: number
  remainFuel?: number
  tripFuel?: number
  fuelUplifted?: number
  depStnFuelUplifted?: string
  // Crew
  cpt1?: string
  fo1?: string
  obs1?: string
  cpt2?: string
  fo2?: string
  eob?: string
  status: 'SCHEDULED' | 'DEPARTED' | 'ARRIVED' | 'DELAYED' | 'CANCELLED'
  isLocked?: boolean
}

export type OdrRecord = {
  odrNumber: string
  fltDate: string
  acRegNbr: string
  fltNbr: string
  depStn: string
  arrStn: string
  cptName: string
  foName: string
  std: string
  sta: string
  atd: string
  ata: string
  blockHrs: string
  fltHrs: string
  isExceedDutyHour: boolean
  isRhm: boolean // Rest Hour Minimal
  isApproved: boolean // Captain approval
  isChecked: boolean // FOO Checked
  remarks?: string
  discrepancies?: string
  createdDate: string
}

export type CrewMember = {
  id: number
  crewCode: string
  name: string
  designation: 'CPT' | 'FO' | 'FOO' | 'EOB'
  active: boolean
}

export type CpdRecord = {
  id: number
  crewCode: string
  crewName: string
  designation: string
  fltDate: string
  fltNbr: string
  tailNbr: string
  route: string
  blockHours: number
  flightHours: number
  perDiemAmount: number
  currency: string
  status: 'PENDING' | 'APPROVED' | 'PAID'
}

/** SysLog row shown in "Messages Status" (flightMvt.aspx gvData). */
export type MvtLog = {
  id: number
  /** ISO timestamp (UTC) */
  at: string
  type: 'dep' | 'arr' | 'dla'
  message: string
  status: 'Success' | 'Failed'
}
