/**
 * Dispatcher (crew transport) data model, mirroring the legacy
 * airmarkadmin.Transport* tables used by MyCbs Dispatcher pages.
 */

export const unitTypes = [
  'CAR',
  'VAN',
  'MINIBUS',
  'BUS',
  'MOTORCYCLE',
  'OTHER',
] as const
export type UnitType = (typeof unitTypes)[number]

export const ownershipTypes = ['COMPANY', 'RENTAL', 'OTHER'] as const
export type OwnershipType = (typeof ownershipTypes)[number]

export const unitStatuses = [
  'AVAILABLE',
  'IN_USE',
  'MAINTENANCE',
  'INACTIVE',
] as const
export type UnitStatus = (typeof unitStatuses)[number]

/** TransportUnit */
export type Unit = {
  id: string
  unitCode: string
  plateNumber: string
  unitType: UnitType
  brand: string
  model: string
  productionYear: number | null
  passengerCapacity: number | null
  ownershipType: OwnershipType
  status: UnitStatus
  notes: string
  /** INACTIVE units are soft deleted (IsDeleted = 1) */
  isDeleted: boolean
}

/** TransportDriverProfile (+ StaffList identity) */
export type Driver = {
  id: string
  staffId: number
  driverName: string
  driverCode: string
  /** normalized 62xxxxxxxxxx */
  whatsAppNumber: string
  licenseNumber: string
  licenseType: string
  /** yyyy-MM-dd or '' */
  licenseExpiryDate: string
  emergencyContact: string
  isActive: boolean
}

/** TransportDriverUnitAssignment */
export type DriverUnitAssignment = {
  id: string
  driverId: string
  unitId: string
  /** ISO local datetime */
  effectiveFrom: string
  /** null = active */
  effectiveTo: string | null
  notes: string
  assignedBy: string
}

export type DispatcherSettings = {
  maxDutyHours: number
  updatedAt: string | null
  updatedBy: string | null
}

export const scheduleItemTypes = [
  'FLIGHT',
  'COMMERCIAL',
  'MEDEX',
  'SIMULATOR',
  'STAFF',
] as const
export type ScheduleItemType = (typeof scheduleItemTypes)[number]

/** MEDEX / SIMULATOR / STAFF: two legs (PICKUP / RETURN) instead of a flight. */
export const eventTypes: ScheduleItemType[] = ['MEDEX', 'SIMULATOR', 'STAFF']

export const itemTypeLabel: Record<ScheduleItemType, string> = {
  FLIGHT: 'MY Indo',
  COMMERCIAL: 'Extra Crew',
  MEDEX: 'Medex',
  SIMULATOR: 'Simulator',
  STAFF: 'Staff',
}

export const itemTypeTabLabel: Record<ScheduleItemType, string> = {
  FLIGHT: 'MY Indo Flight',
  COMMERCIAL: 'Extra Crew',
  MEDEX: 'Medex',
  SIMULATOR: 'Simulator',
  STAFF: 'Staff Pickup',
}

export type LegType = 'PICKUP' | 'RETURN'

/** TransportScheduleFlight */
export type ScheduleFlight = {
  /** crew key prefix: flight-sked segment key for MY Indo flights, else a local key */
  key: string
  sequence: number
  flightType: ScheduleItemType
  airline: string
  legType: LegType | null
  legLocation: string
  flightNumber: string
  aircraftReg: string
  depStn: string
  arrStn: string
  /** local yyyy-MM-ddTHH:mm */
  departureAt: string
  arrivalAt: string
}

/** TransportScheduleCrew */
export type ScheduleCrew = {
  flightKey: string
  /** CPT1, FO1, EOB, EC1, STF1 ... */
  position: string
  role: string
  name: string
  designation: string
  whatsApp: string
  isExtra: boolean
  /** BPK / IBU — MEDEX / SIMULATOR / STAFF only */
  salutation: string
}

export const crewKeyOf = (c: Pick<ScheduleCrew, 'flightKey' | 'position'>) =>
  `${c.flightKey}|${c.position}`

export type TransportMode = 'COMPANY' | 'GRAB' | 'SELF'

export const transportModeLabel: Record<TransportMode, string> = {
  COMPANY: 'Driver',
  GRAB: 'Voucher',
  SELF: 'KS (own vehicle)',
}

export type PickupStatus = 'PLANNED' | 'COMPLETED' | 'CANCELLED'

/** TransportAssignment */
export type Pickup = {
  id: string
  mode: TransportMode
  driverId: string | null
  unitId: string | null
  /** local yyyy-MM-ddTHH:mm */
  pickupAt: string
  finishAt: string
  pickupAddress: string
  destinationAddress: string
  voucherReason: string
  crewKeys: string[]
  status: PickupStatus
}

export type ScheduleStatus = 'DRAFT' | 'READY' | 'COMPLETED'

export type HistoryEntry = {
  at: string
  by: string
  action: string
  summary: string
}

/** TransportSchedule */
export type Schedule = {
  id: string
  /** revisions are counted per source (first MY Indo flight, else own id) */
  sourceKey: string
  revisionNumber: number
  /** yyyy-MM-dd */
  scheduleDate: string
  status: ScheduleStatus
  flights: ScheduleFlight[]
  crews: ScheduleCrew[]
  pickups: Pickup[]
  createdAt: string
  createdBy: string
  updatedAt: string | null
  updatedBy: string | null
  deleted: boolean
  deletedAt: string | null
  deletedBy: string | null
  history: HistoryEntry[]
}

export type ReportStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED'

/** One trip the driver typed on the daily report (TransportDailyReportCrew). */
export type ReportTrip = {
  pickupId: string
  tripName: string
  departedAt: string
  arrivedAt: string
  kmStart: number
  kmEnd: number
  address: string
  remarks: string
  fuel: number
  toll: number
  parking: number
  other: number
}

/** TransportDailyReport (one per driver per schedule) */
export type DailyReport = {
  id: string
  driverId: string
  scheduleId: string
  unitId: string | null
  /** yyyy-MM-dd */
  reportDate: string
  status: ReportStatus
  /** local yyyy-MM-ddTHH:mm */
  inAt: string | null
  outAt: string | null
  overtimeReason: string
  submittedAt: string | null
  reviewedAt: string | null
  reviewedBy: string | null
  reviewNotes: string
  trips: ReportTrip[]
}

/** Crew roster entry (StaffList with a FltCrewCode) / office staff. */
export type StaffMember = {
  staffId: number
  name: string
  crewCode: string
  designation: string
  whatsApp: string
  isCrew: boolean
}
