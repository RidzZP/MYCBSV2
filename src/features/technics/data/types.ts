/**
 * Technics / WMS entities migrated from MyCbs (EnggWms*.aspx, WmsDbHelper.vb).
 * Names follow the legacy tables (MasterWarehouse = Station, MasterRack =
 * Main Location, MasterBin = Sub Location, Parts = inventory record).
 */

export type TypeCode = 'ROT' | 'CON' | 'TLS'
export type RecordStatus = 'ACTIVE' | 'INACTIVE'

export const typeCodes: { code: TypeCode; name: string; short: string }[] = [
  { code: 'ROT', name: 'Rotables', short: 'Rotable' },
  { code: 'CON', name: 'Consumables', short: 'Consumable' },
  { code: 'TLS', name: 'Tools & Assets', short: 'Tool / Asset' },
]
export const typeName = (t: string) =>
  typeCodes.find((x) => x.code === t)?.name ?? '-'

/** MasterWarehouse */
export type Station = {
  id: string
  name: string
  remarks: string
  status: RecordStatus
}

/** MasterRack */
export type MainLocation = {
  id: string
  stationId: string
  name: string
  status: RecordStatus
}

/** MasterBin */
export type SubLocation = {
  id: string
  stationId: string
  mainLocationId: string
  name: string
  status: RecordStatus
}

/** MasterVendor */
export type Vendor = {
  id: string
  name: string
  address: string
  phone: string
  pic: string
  email: string
  isMaintenance: boolean
  status: RecordStatus
}

/** MasterATA */
export type AtaChapter = { code: string; description: string }

/** MasterEquipmentState ("Status") */
export type EquipmentState = {
  id: string
  name: string
  code: string
  types: TypeCode[]
  remarks: string
}

/** MasterEquipmentSubState ("Condition") */
export type SubState = {
  id: string
  stateId: string
  name: string
  code: string
  types: TypeCode[]
}

/** MasterParts (catalog definition) */
export type MasterPart = {
  partNbr: string
  name: string
  minQty: number
  remarks: string
  type: TypeCode
  /** ApplicabilityPartToTail */
  aircraft: string[]
  ataCode: string
  status: RecordStatus
  createdAt: string
}

/** Alternate part numbers (main PN -> alternates). */
export type AlternatePart = {
  mainPartNbr: string
  altPartNbr: string
  type: TypeCode
}

export type CalibUom = 'DAYS' | 'WEEKS' | 'MONTHS' | 'YEARS'

/** PartRelocateRequest (status PENDING). */
export type RelocateRequest = {
  id: string
  targetStationId: string
  qty: number
  requestedAt: string
  requestedBy: string
}

/** Parts (one inventory record). */
export type Part = {
  id: string
  partNbr: string
  serialNbr: string
  type: TypeCode
  qty: number
  poNbr: string
  cost: number
  stationId: string
  mainLocationId: string
  subLocationId: string
  companyId: string
  vendorId: string
  stateId: string
  subStateId: string
  /** yyyy-MM-dd */
  expiryDate: string
  calibUom: CalibUom
  calibInterval: number
  /** yyyy-MM-dd */
  lastCalibrated: string
  /** installed (ROT) / issued (TLS) aircraft */
  liveAcReg: string
  liveDate: string
  liveBy: string
  /** consumables issued to aircraft (last Parts Out) */
  usedToAircraft: string
  usedDate: string
  usedBy: string
  remarks: string
  /** fUnused: scrapped or exchanged */
  unused: boolean
  deactivation: 'SCRAPPED' | 'EXCHANGED' | null
  pendingRelocate: RelocateRequest | null
  updatedAt: string
}

/** PartsHistory */
export type HistoryEntry = {
  id: string
  partId: string
  type: string
  status: string
  remarks: string
  station: string
  at: string
  by: string
}

export type Company = { id: string; name: string }

/** TechnicsPermissions */
export type Permission = {
  code: string
  featureCode: string
  featureName: string
  actionName: string
}

/** TechnicsRoles + TechnicsRolePermissions */
export type Role = {
  id: string
  code: string
  name: string
  description: string
  isSystem: boolean
  isActive: boolean
  permissions: string[]
}

/** StaffList (engineers / store keepers) */
export type Staff = {
  id: number
  loginId: string
  name: string
  designation: string
}

/** StaffTechnicsRole + StaffWarehouseAccess */
export type StaffAccess = {
  staffId: number
  roleId: string
  stationIds: string[]
}
