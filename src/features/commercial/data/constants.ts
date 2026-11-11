/**
 * Lookups migrated from MyCbs (MYAirmarkCRS) Commercial pages.
 * Values mirror the legacy lookup tables (BookingRequestTypes,
 * BookingRequestPriority, Currencies, AWBProcessStatus, …).
 */
import { type CSSProperties } from 'react'
import { bookingCustomers } from '@/features/flight-sked/data/constants'

/** BookingGroup 1..5 -> customer (AA Express, AA Cargo, MYIndo, MYGlobal, MYJet). */
export const bookingGroups = bookingCustomers.map((c) => ({
  id: c.legendCode,
  code: c.code,
  name: c.name,
  color: c.color,
}))

export const groupById = (id: number) => bookingGroups.find((g) => g.id === id)

/** Background used by the Bookings grid "Nbr PAG" cell (legacy colors). */
export function groupCellStyle(id: number): CSSProperties {
  switch (id) {
    case 1:
      return { backgroundColor: '#FF99FF', color: '#000' }
    case 2:
      return { backgroundColor: '#FF0066', color: '#fff' }
    case 3:
      return { backgroundColor: '#FFFF00', color: '#000' }
    default:
      return {}
  }
}

/** Booking status (AWBProcessStatus) — the page only offers 1 and 3. */
export const bookingStatuses = [
  { id: 1, name: 'Tentative' },
  { id: 3, name: 'Confirmed' },
] as const
export type BookingStatusId = (typeof bookingStatuses)[number]['id']
export const TENTATIVE_COLOR = '#D22B2B'

export const bookingTypes = [
  { id: 1, name: 'Spot' },
  { id: 2, name: 'Contract' },
  { id: 3, name: 'Allotment' },
  { id: 4, name: 'Charter' },
] as const

export const priorities = [
  { id: 1, name: 'Normal' },
  { id: 2, name: 'Priority' },
  { id: 3, name: 'Express' },
] as const

export const currencies = [
  { id: 1, name: 'USD' },
  { id: 2, name: 'IDR' },
  { id: 3, name: 'SGD' },
] as const

export const currencyName = (id: number) =>
  currencies.find((c) => c.id === id)?.name ?? '-'

/** The 12 cargo classification flags on BRDetails. */
export const cargoAttributes = [
  { key: 'oddSize', short: 'Odd', label: 'Odd Size Cargo', phrase: 'Odd Size' },
  { key: 'long', short: 'Long', label: 'Long Cargo', phrase: 'Long Cargo' },
  { key: 'coldRoom', short: 'Cold', label: 'Cold Room', phrase: 'Cold Room' },
  {
    key: 'perishable',
    short: 'Perish',
    label: 'Perishable',
    phrase: 'Perishable',
  },
  {
    key: 'dangerousGoods',
    short: 'DG',
    label: 'Dangerous Goods',
    phrase: 'Dangerous Goods',
  },
  { key: 'fragile', short: 'Fragile', label: 'Fragile', phrase: 'Fragile' },
  {
    key: 'highDensity',
    short: 'Dense',
    label: 'High Density',
    phrase: 'High Density',
  },
  { key: 'valuable', short: 'Value', label: 'Valuable', phrase: 'Valuable' },
  { key: 'vaccine', short: 'Vacc', label: 'Vaccine', phrase: 'Vaccine' },
  {
    key: 'useBulk',
    short: 'Bulk',
    label: 'Use Bulk',
    phrase: 'For Bulk Loading',
  },
  {
    key: 'generalCargo',
    short: 'GenCgo',
    label: 'General Cargo',
    phrase: 'General Cargo',
  },
  {
    key: 'avi',
    short: 'AVI',
    label: 'Live Animals (AVI)',
    phrase: 'Live Animals',
  },
] as const
export type CargoAttributeKey = (typeof cargoAttributes)[number]['key']
export type CargoAttributes = Record<CargoAttributeKey, boolean>
export const emptyAttributes = (): CargoAttributes =>
  Object.fromEntries(
    cargoAttributes.map((a) => [a.key, false])
  ) as CargoAttributes

/** Legacy sizing constants (GlobalVariables.vb). */
export const PIVOT_WEIGHT = 1650
export const CBM_PER_PAG = 9.6
export const VOLUME_DIVISOR = 6000
export const AWB_PREFIX = '585'
export const MAX_AWB_GENERATE = 200

/** AWBStatusHistory FSU codes offered in "Update AWB Flt Status". */
export const fsuCodes = [
  { id: 8, code: 'FOH', name: 'Freight on hand' },
  { id: 9, code: 'RCT', name: 'Received from another airline' },
  { id: 11, code: 'RCS', name: 'Ready for carriage (accepted)' },
  { id: 12, code: 'MAN', name: 'Manifested' },
  { id: 14, code: 'DIS', name: 'Discrepancy' },
  { id: 17, code: 'DEP', name: 'Departed' },
  { id: 18, code: 'RCF', name: 'Received from flight' },
  { id: 19, code: 'AWD', name: 'Arrival documents delivered' },
  { id: 21, code: 'NFD', name: 'Consignee notified' },
  { id: 23, code: 'DLV', name: 'Delivered to consignee' },
] as const

export const discrepancyCodes = [
  { code: 'FDAW', name: 'Found AWB' },
  { code: 'FDCA', name: 'Found cargo' },
  { code: 'MSAW', name: 'Missing AWB' },
  { code: 'MSCA', name: 'Missing cargo' },
  { code: 'DFLD', name: 'Definitely loaded' },
  { code: 'OFLD', name: 'Offloaded' },
  { code: 'OVCD', name: 'Overcarried' },
  { code: 'SSPD', name: 'Shipment shortshipped' },
] as const

/** CustomerCompanies.AgentType */
export const agentTypes = [
  { id: 1, name: 'Agent' },
  { id: 2, name: 'Third Party' },
  { id: 3, name: 'Interline' },
] as const
export const agentTypeName = (id: number) =>
  agentTypes.find((t) => t.id === id)?.name ?? '-'

export const departments = [
  { id: 1, name: 'Commercial' },
  { id: 2, name: 'Finance' },
  { id: 3, name: 'Legal' },
  { id: 4, name: 'Ground Operations' },
] as const

export const documentTypes = [
  'Business License (NIB)',
  'Tax Registration (NPWP)',
  'Agency Agreement',
  'IATA Accreditation',
  'Regulated Agent Certificate',
  'Company Deed',
] as const

/** Days before expiry when a partner document counts as "Expiring". */
export const EXPIRING_DAYS = 30

/** AWBNbrs.iAWBProcessStatus values counted as "unused". */
export const AWB_UNUSED_STATUSES = [100, 6] as const
export const AWB_FREE_UNUSED_STATUSES = [0, 100, 6] as const
