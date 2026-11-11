import { addDays, format, subDays } from 'date-fns'
import { Faker, en } from '@faker-js/faker'
import { aircraft as fleet } from '@/features/flight-sked/data/flight-segments'
import { permissions } from './permissions'
import {
  type AlternatePart,
  type AtaChapter,
  type Company,
  type EquipmentState,
  type HistoryEntry,
  type MainLocation,
  type MasterPart,
  type Part,
  type Role,
  type Staff,
  type StaffAccess,
  type Station,
  type SubLocation,
  type SubState,
  type TypeCode,
  type Vendor,
} from './types'

/**
 * Seeded faker stand-in for the WMS tables. Deterministic so a reload shows
 * the same inventory; mutations live in the zustand store (store.ts).
 */
const f = new Faker({ locale: [en] })
f.seed(2026)

const ISO = 'yyyy-MM-dd'
const today = new Date()
let seq = 0
export const newId = (prefix: string) =>
  `${prefix}-${(++seq).toString(36).toUpperCase()}${f.string.alphanumeric({ length: 4, casing: 'upper' })}`

export const aircraftRegs = fleet.map((a) => a.acReg)

export const companies: Company[] = [
  { id: 'CO-MYI', name: 'MY INDO AIRLINES' },
  { id: 'CO-AMK', name: 'AIRMARK' },
  { id: 'CO-MYG', name: 'MY GLOBAL' },
  { id: 'CO-MYJ', name: 'MY JET' },
]
export const DEFAULT_COMPANY_ID = 'CO-MYI'

// ------------------------------------------------------------- stations
const stationSeed: [string, string, string?][] = [
  ['CGK - CAWANG', 'Main store, Cawang office'],
  ['CGK - SOEKARNO HATTA', 'Line maintenance store, cargo terminal'],
  ['BPN - BALIKPAPAN', 'Outstation store'],
  ['SUB - SURABAYA', 'Outstation store'],
  ['KNO - MEDAN', 'Outstation store'],
  ['DPS - DENPASAR', 'Line station kit'],
  ['HLP - HALIM', 'Closed store', 'INACTIVE'],
]
export const initialStations: Station[] = stationSeed.map(
  ([name, remarks, status]) => ({
    id: newId('WH'),
    name,
    remarks,
    status: status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
  })
)

export const initialMainLocations: MainLocation[] = []
export const initialSubLocations: SubLocation[] = []
for (const st of initialStations) {
  const racks = st.name.startsWith('CGK - CAWANG')
    ? ['RK-1A', 'RK-1B', 'RK-2A', 'SHELF-3', 'HAZMAT CABINET']
    : ['RK-1A', 'RK-1B', 'SHELF-2']
  racks.forEach((name, i) => {
    const rack: MainLocation = {
      id: newId('RK'),
      stationId: st.id,
      name,
      status:
        i === racks.length - 1 && f.datatype.boolean(0.2)
          ? 'INACTIVE'
          : 'ACTIVE',
    }
    initialMainLocations.push(rack)
    const bins = f.number.int({ min: 2, max: 4 })
    for (let b = 1; b <= bins; b++)
      initialSubLocations.push({
        id: newId('BN'),
        stationId: st.id,
        mainLocationId: rack.id,
        name: `BIN-${String.fromCharCode(64 + b)}${i + 1}`,
        status: 'ACTIVE',
      })
  })
}

// ------------------------------------------------------------- vendors / ATA
const vendorNames = [
  'HONEYWELL AEROSPACE',
  'COLLINS AEROSPACE',
  'SAFRAN LANDING SYSTEMS',
  'GMF AEROASIA',
  'AAR CORP',
  'BOEING DISTRIBUTION',
  'SATAIR',
  'PARKER AEROSPACE',
  'AVIALL SERVICES',
  'PT DIRGANTARA PARTS',
]
export const initialVendors: Vendor[] = vendorNames.map((name, i) => ({
  id: newId('VD'),
  name,
  address: f.location.streetAddress({ useFullAddress: true }),
  phone: f.phone.number({ style: 'international' }),
  pic: f.person.fullName(),
  email: `sales@${name.split(' ')[0].toLowerCase()}.com`,
  isMaintenance: i % 3 === 0,
  status: i === vendorNames.length - 1 ? 'INACTIVE' : 'ACTIVE',
}))

export const initialAtas: AtaChapter[] = [
  ['21', 'Air Conditioning'],
  ['23', 'Communications'],
  ['24', 'Electrical Power'],
  ['27', 'Flight Controls'],
  ['28', 'Fuel'],
  ['29', 'Hydraulic Power'],
  ['32', 'Landing Gear'],
  ['33', 'Lights'],
  ['34', 'Navigation'],
  ['36', 'Pneumatic'],
  ['49', 'Airborne Auxiliary Power'],
  ['71', 'Power Plant'],
].map(([code, description]) => ({ code, description }))

// ------------------------------------------------------------- status & condition
const st = (
  name: string,
  code: string,
  types: TypeCode[],
  remarks = ''
): EquipmentState => ({
  id: newId('ST'),
  name,
  code,
  types,
  remarks,
})
export const initialStates: EquipmentState[] = [
  st('Serviceable', 'SVC', ['ROT', 'CON', 'TLS'], 'Ready for use'),
  st('Unserviceable', 'USV', ['ROT', 'CON', 'TLS']),
  st('Repair', 'RPR', ['ROT', 'TLS'], 'Sent to / waiting repair shop'),
  st('Installed', 'INS', ['ROT'], 'Installed on aircraft'),
  st('Overhaul', 'OH', ['ROT']),
  st('Calibration Due', 'CAL', ['TLS']),
  st('Expired', 'EXP', ['CON']),
  st('Quarantine', 'QRT', ['ROT', 'CON', 'TLS'], 'Pending inspection'),
]
export const stateByCode = (code: string) =>
  initialStates.find((s) => s.code === code)!

const sub = (
  stateCode: string,
  name: string,
  code: string,
  types: TypeCode[]
): SubState => ({
  id: newId('SS'),
  stateId: stateByCode(stateCode).id,
  name,
  code,
  types,
})
export const initialSubStates: SubState[] = [
  sub('SVC', 'New', 'NEW', ['ROT', 'CON', 'TLS']),
  sub('SVC', 'Overhauled', 'OHC', ['ROT']),
  sub('SVC', 'Repaired', 'REP', ['ROT', 'TLS']),
  sub('SVC', 'In Fly Away Kit', 'FAK', ['ROT', 'CON']),
  sub('USV', 'As Removed', 'AR', ['ROT', 'TLS']),
  sub('USV', 'Beyond Economic Repair', 'BER', ['ROT', 'TLS']),
  sub('RPR', 'Waiting Quotation', 'WQ', ['ROT', 'TLS']),
  sub('QRT', 'Damaged Packaging', 'DPK', ['ROT', 'CON', 'TLS']),
]

// ------------------------------------------------------------- master parts
const rotNames = [
  'STARTER GENERATOR',
  'FUEL PUMP',
  'WHEEL ASSY MLG',
  'BRAKE ASSY',
  'FLAP ACTUATOR',
  'RADOME',
  'TRANSPONDER',
  'VHF COMM TRANSCEIVER',
  'HYDRAULIC PUMP',
  'APU STARTER',
  'PACK VALVE',
  'BLEED AIR VALVE',
  'GENERATOR CONTROL UNIT',
  'WEATHER RADAR RT',
  'LANDING LIGHT',
  'FUEL CONTROL UNIT',
  'NOSE WHEEL ASSY',
  'AIR CYCLE MACHINE',
]
const conNames = [
  'O-RING',
  'ENGINE OIL MOBIL JET II',
  'SEALANT PR-1422',
  'LOCKWIRE 0.032',
  'FILTER ELEMENT',
  'COTTER PIN',
  'HYDRAULIC FLUID SKYDROL LD-4',
  'GREASE AEROSHELL 33',
  'RIVET MS20470',
  'SAFETY CABLE',
  'CLEANING SOLVENT',
  'TAPE SPEED 425',
  'BATTERY 9V',
  'GASKET',
]
const tlsNames = [
  'TORQUE WRENCH 20-100 NM',
  'TIRE PRESSURE GAUGE',
  'MULTIMETER FLUKE 87V',
  'TOW BAR',
  'AXLE JACK',
  'BORESCOPE',
  'PITOT STATIC TESTER',
  'CRIMPING TOOL',
  'NITROGEN CHARGING KIT',
]

const ataFor: Record<string, string> = {
  STARTER: '24',
  GENERATOR: '24',
  FUEL: '28',
  WHEEL: '32',
  BRAKE: '32',
  FLAP: '27',
  RADOME: '34',
  TRANSPONDER: '34',
  VHF: '23',
  HYDRAULIC: '29',
  APU: '49',
  PACK: '21',
  BLEED: '36',
  WEATHER: '34',
  LANDING: '33',
  NOSE: '32',
  AIR: '21',
}

function partNumber() {
  return f.helpers.arrayElement([
    () =>
      `${f.string.numeric(3)}-${f.string.numeric(5)}-${f.string.numeric(4)}`,
    () => `${f.string.numeric(7)}-${f.number.int({ min: 1, max: 9 })}`,
    () => `MS${f.string.numeric(5)}-${f.string.numeric(3)}`,
    () =>
      `${f.string.alpha({ length: 2, casing: 'upper' })}${f.string.numeric(4)}${f.string.alpha({ length: 1, casing: 'upper' })}`,
  ])()
}

function makeMaster(name: string, type: TypeCode): MasterPart {
  const ata =
    Object.entries(ataFor).find(([k]) => name.startsWith(k))?.[1] ?? ''
  return {
    partNbr: partNumber(),
    name,
    minQty: type === 'CON' ? f.number.int({ min: 5, max: 40 }) : 0,
    remarks: f.datatype.boolean(0.2) ? 'Check shelf life on receipt' : '',
    type,
    aircraft: f.helpers.arrayElements(aircraftRegs, {
      min: 1,
      max: aircraftRegs.length,
    }),
    ataCode: type === 'ROT' ? ata : '',
    status: 'ACTIVE',
    createdAt: format(subDays(today, f.number.int({ min: 30, max: 700 })), ISO),
  }
}

export const initialMasterParts: MasterPart[] = [
  ...rotNames.map((n) => makeMaster(n, 'ROT')),
  ...conNames.map((n) => makeMaster(n, 'CON')),
  ...tlsNames.map((n) => makeMaster(n, 'TLS')),
]
// a second (alternate) PN for a few rotables / consumables
export const initialAlternates: AlternatePart[] = []
for (const m of initialMasterParts
  .filter((x) => x.type !== 'TLS')
  .slice(0, 30)) {
  if (!f.datatype.boolean(0.25)) continue
  const alt = makeMaster(m.name, m.type)
  initialMasterParts.push(alt)
  initialAlternates.push({
    mainPartNbr: m.partNbr,
    altPartNbr: alt.partNbr,
    type: m.type,
  })
}

// ------------------------------------------------------------- staff & roles
export const initialStaff: Staff[] = [
  {
    id: 1,
    loginId: 'demo.user',
    name: 'Demo User',
    designation: 'Technics Manager',
  },
  ...Array.from({ length: 15 }, (_, i) => ({
    id: i + 2,
    loginId: `eng${i + 2}`,
    name: f.person.fullName(),
    designation: f.helpers.arrayElement([
      'Store Keeper',
      'Licensed Engineer',
      'Mechanic',
      'Planner',
      'Technical Records',
    ]),
  })),
]

const all = permissions
  .map((x) => x.code)
  .filter((c) => !c.endsWith('STATION_SCOPED'))
const pick = (prefixes: string[], extra: string[] = []) =>
  permissions
    .map((x) => x.code)
    .filter((c) => prefixes.some((p) => c.startsWith(p)))
    .concat(extra)

export const initialRoles: Role[] = [
  {
    id: newId('RL'),
    code: 'TECHNICS_ADMIN',
    name: 'Technics Administrator',
    description: 'Full access to every Technics menu and all stations.',
    isSystem: true,
    isActive: true,
    permissions: all,
  },
  {
    id: newId('RL'),
    code: 'NO_ACCESS',
    name: 'No Technics Access',
    description: 'User cannot open Technics menus.',
    isSystem: true,
    isActive: true,
    permissions: [],
  },
  {
    id: newId('RL'),
    code: 'STORE_KEEPER',
    name: 'Store Keeper',
    description: 'Manages stock at assigned stations.',
    isSystem: false,
    isActive: true,
    permissions: pick(
      ['TECHNICS.INVENTORY.'],
      [
        'TECHNICS.PARTS_REPORT.VIEW',
        'TECHNICS.MASTER_PARTS.VIEW',
        'TECHNICS.STATIONS.VIEW',
        'TECHNICS.STATIONS.CREATE_LOCATION',
        'TECHNICS.STATIONS.EDIT_LOCATION',
      ]
    ).filter((c) => c !== 'TECHNICS.INVENTORY.ALL_STATIONS'),
  },
  {
    id: newId('RL'),
    code: 'ENGINEER',
    name: 'Line Engineer',
    description: 'Install / issue parts at assigned stations.',
    isSystem: false,
    isActive: true,
    permissions: [
      'TECHNICS.INVENTORY.VIEW',
      'TECHNICS.INVENTORY.SAVE_PART',
      'TECHNICS.INVENTORY.ISSUE_CONSUMABLE',
      'TECHNICS.INVENTORY.ACCEPT_RELOCATION',
      'TECHNICS.INVENTORY.STATION_SCOPED',
      'TECHNICS.PARTS_REPORT.VIEW',
    ],
  },
  {
    id: newId('RL'),
    code: 'VIEWER',
    name: 'Viewer',
    description: 'Read-only inventory and report.',
    isSystem: false,
    isActive: true,
    permissions: [
      'TECHNICS.INVENTORY.VIEW',
      'TECHNICS.PARTS_REPORT.VIEW',
      'TECHNICS.MASTER_PARTS.VIEW',
    ],
  },
]
const roleId = (code: string) => initialRoles.find((r) => r.code === code)!.id
const activeStations = initialStations.filter((s) => s.status === 'ACTIVE')

export const initialStaffAccess: StaffAccess[] = initialStaff.map((s) => {
  if (s.id === 1)
    return { staffId: 1, roleId: roleId('TECHNICS_ADMIN'), stationIds: [] }
  const code = f.helpers.arrayElement([
    'STORE_KEEPER',
    'ENGINEER',
    'VIEWER',
    'NO_ACCESS',
  ])
  const scoped = code === 'STORE_KEEPER' || code === 'ENGINEER'
  return {
    staffId: s.id,
    roleId: roleId(code),
    stationIds: scoped
      ? f.helpers
          .arrayElements(activeStations, { min: 1, max: 2 })
          .map((x) => x.id)
      : [],
  }
})

/** Signed-in user (StaffList.idSL from the session in the legacy app). */
export const CURRENT_STAFF_ID = 1

// ------------------------------------------------------------- inventory
export const initialParts: Part[] = []
export const initialHistory: HistoryEntry[] = []

const engineers = initialStaff.slice(1).map((s) => s.name)
const racksOf = (stationId: string) =>
  initialMainLocations.filter(
    (r) => r.stationId === stationId && r.status === 'ACTIVE'
  )
const binsOf = (rackId: string) =>
  initialSubLocations.filter((b) => b.mainLocationId === rackId)

function addHistory(
  part: Part,
  type: string,
  status: string,
  remarks: string,
  at: Date,
  by: string
) {
  initialHistory.push({
    id: newId('HS'),
    partId: part.id,
    type,
    status,
    remarks,
    station: initialStations.find((s) => s.id === part.stationId)?.name ?? '',
    at: at.toISOString(),
    by,
  })
}

function makePart(master: MasterPart): Part {
  const station = f.helpers.weightedArrayElement([
    { weight: 5, value: activeStations[0] },
    { weight: 3, value: activeStations[1] },
    ...activeStations.slice(2).map((s) => ({ weight: 1, value: s })),
  ])
  const rack = f.helpers.arrayElement(racksOf(station.id))
  const bin = f.datatype.boolean(0.8)
    ? f.helpers.arrayElement(binsOf(rack.id))
    : undefined
  const type = master.type
  const stateCodes =
    type === 'ROT'
      ? ['SVC', 'SVC', 'SVC', 'USV', 'RPR', 'OH']
      : type === 'CON'
        ? ['SVC', 'SVC', 'SVC', 'SVC', 'EXP', 'QRT']
        : ['SVC', 'SVC', 'SVC', 'CAL', 'RPR']
  const state = stateByCode(f.helpers.arrayElement(stateCodes))
  const subs = initialSubStates.filter(
    (s) => s.stateId === state.id && s.types.includes(type)
  )
  const created = subDays(today, f.number.int({ min: 5, max: 400 }))
  const part: Part = {
    id: newId('PT'),
    partNbr: master.partNbr,
    serialNbr:
      type === 'CON'
        ? '-'
        : type === 'TLS'
          ? `TL-${f.string.numeric(4)}`
          : f.string.alphanumeric({ length: 8, casing: 'upper' }),
    type,
    qty: type === 'CON' ? f.number.int({ min: 0, max: 120 }) : 1,
    poNbr: f.datatype.boolean(0.7) ? `PO-${f.string.numeric(6)}` : '',
    cost: f.number.int({ min: 5, max: type === 'ROT' ? 45000 : 900 }),
    stationId: station.id,
    mainLocationId: rack.id,
    subLocationId: bin?.id ?? '',
    companyId: f.helpers.weightedArrayElement([
      { weight: 6, value: DEFAULT_COMPANY_ID },
      { weight: 1, value: 'CO-AMK' },
      { weight: 1, value: 'CO-MYG' },
    ]),
    vendorId: f.datatype.boolean(0.8)
      ? f.helpers.arrayElement(initialVendors.slice(0, -1)).id
      : '',
    stateId: state.id,
    subStateId:
      subs.length && f.datatype.boolean(0.6)
        ? f.helpers.arrayElement(subs).id
        : '',
    expiryDate:
      type === 'CON' && f.datatype.boolean(0.6)
        ? format(addDays(today, f.number.int({ min: -30, max: 600 })), ISO)
        : '',
    calibUom: 'MONTHS',
    calibInterval: type === 'TLS' ? f.helpers.arrayElement([6, 12, 24]) : 0,
    lastCalibrated:
      type === 'TLS'
        ? format(subDays(today, f.number.int({ min: 10, max: 400 })), ISO)
        : '',
    liveAcReg: '',
    liveDate: '',
    liveBy: '',
    usedToAircraft: '',
    usedDate: '',
    usedBy: '',
    remarks: f.datatype.boolean(0.2)
      ? f.helpers.arrayElement([
          'Received with CRS',
          'Robbed from spare kit',
          'Awaiting EASA Form 1',
        ])
      : '',
    unused: false,
    deactivation: null,
    pendingRelocate: null,
    updatedAt: created.toISOString(),
  }
  addHistory(
    part,
    'Created',
    state.name,
    'Initial stock registration',
    created,
    'System Admin'
  )

  if (type === 'ROT' && f.datatype.boolean(0.2)) {
    const ins = stateByCode('INS')
    const at = subDays(today, f.number.int({ min: 1, max: 60 }))
    part.stateId = ins.id
    part.subStateId = ''
    part.liveAcReg = f.helpers.arrayElement(aircraftRegs)
    part.liveDate = format(at, ISO)
    part.liveBy = f.helpers.arrayElement(engineers)
    part.updatedAt = at.toISOString()
    addHistory(
      part,
      'Installed',
      'Installed',
      `Installed on ${part.liveAcReg}`,
      at,
      part.liveBy
    )
  }
  if (type === 'TLS' && f.datatype.boolean(0.2)) {
    const at = subDays(today, f.number.int({ min: 1, max: 20 }))
    part.liveAcReg = f.helpers.arrayElement(aircraftRegs)
    part.liveDate = format(at, ISO)
    part.liveBy = f.helpers.arrayElement(engineers)
  }
  if (type === 'CON' && f.datatype.boolean(0.3)) {
    const at = subDays(today, f.number.int({ min: 1, max: 30 }))
    part.usedToAircraft = f.helpers.arrayElement(aircraftRegs)
    part.usedDate = format(at, ISO)
    part.usedBy = f.helpers.arrayElement(engineers)
    addHistory(
      part,
      'Parts Out',
      state.name,
      `Issued ${f.number.int({ min: 1, max: 6 })} to ${part.usedToAircraft}`,
      at,
      part.usedBy
    )
  }
  return part
}

for (const m of initialMasterParts) {
  const n =
    m.type === 'ROT'
      ? f.number.int({ min: 1, max: 4 })
      : m.type === 'CON'
        ? f.number.int({ min: 1, max: 3 })
        : f.number.int({ min: 1, max: 3 })
  for (let i = 0; i < n; i++) initialParts.push(makePart(m))
}

// a few pending relocations waiting for the target station
for (const part of f.helpers.arrayElements(
  initialParts.filter((p) => !p.liveAcReg),
  4
)) {
  const target = f.helpers.arrayElement(
    activeStations.filter((s) => s.id !== part.stationId)
  )
  const at = subDays(today, f.number.int({ min: 0, max: 3 }))
  part.pendingRelocate = {
    id: newId('RR'),
    targetStationId: target.id,
    qty: part.type === 'CON' ? Math.max(1, Math.floor(part.qty / 2)) : 1,
    requestedAt: at.toISOString(),
    requestedBy: f.helpers.arrayElement(engineers),
  }
  addHistory(
    part,
    'Relocate Request',
    'Relocation In Process',
    `Relocate requested to ${target.name}. Waiting for target station acceptance.`,
    at,
    part.pendingRelocate.requestedBy
  )
}
