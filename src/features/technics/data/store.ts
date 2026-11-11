import { useMemo } from 'react'
import { create } from 'zustand'
import {
  CURRENT_STAFF_ID,
  initialAlternates,
  initialAtas,
  initialHistory,
  initialMainLocations,
  initialMasterParts,
  initialParts,
  initialRoles,
  initialStaff,
  initialStaffAccess,
  initialStates,
  initialStations,
  initialSubLocations,
  initialSubStates,
  initialVendors,
  newId,
} from './mock'
import { ALL_STATIONS, STATION_SCOPED } from './permissions'
import {
  type AlternatePart,
  type AtaChapter,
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
  type Vendor,
} from './types'

/**
 * In-memory stand-in for the WMS tables so masters edited on one page
 * (stations, statuses, vendors, roles…) feed the Inventory page.
 * Replace with react-query + API when the backend lands.
 */
export type TechnicsState = {
  stations: Station[]
  mainLocations: MainLocation[]
  subLocations: SubLocation[]
  vendors: Vendor[]
  atas: AtaChapter[]
  states: EquipmentState[]
  subStates: SubState[]
  masterParts: MasterPart[]
  alternates: AlternatePart[]
  parts: Part[]
  history: HistoryEntry[]
  roles: Role[]
  staff: Staff[]
  staffAccess: StaffAccess[]
}

type TechnicsStore = TechnicsState & {
  update: (fn: (s: TechnicsState) => Partial<TechnicsState>) => void
}

export const useTechnicsStore = create<TechnicsStore>()((set) => ({
  stations: initialStations,
  mainLocations: initialMainLocations,
  subLocations: initialSubLocations,
  vendors: initialVendors,
  atas: initialAtas,
  states: initialStates,
  subStates: initialSubStates,
  masterParts: initialMasterParts,
  alternates: initialAlternates,
  parts: initialParts,
  history: initialHistory,
  roles: initialRoles,
  staff: initialStaff,
  staffAccess: initialStaffAccess,
  update: (fn) => set((s) => fn(s)),
}))

export const currentStaff = initialStaff.find((s) => s.id === CURRENT_STAFF_ID)!

/** History row factory used by every inventory mutation. */
export function historyEntry(
  part: Part,
  stations: Station[],
  type: string,
  status: string,
  remarks: string,
  at = new Date()
): HistoryEntry {
  return {
    id: newId('HS'),
    partId: part.id,
    type,
    status,
    remarks,
    station: stations.find((s) => s.id === part.stationId)?.name ?? '',
    at: at.toISOString(),
    by: currentStaff.name,
  }
}

/**
 * Permissions of the signed-in user (WmsDbHelper.HasCurrentStaffPermission /
 * CanCurrentStaffUseWarehouse). Reactive: changing the user's role or
 * stations on Roles / Station Access applies immediately.
 */
export function useTechnicsAccess() {
  const roles = useTechnicsStore((s) => s.roles)
  const staffAccess = useTechnicsStore((s) => s.staffAccess)
  return useMemo(() => {
    const access = staffAccess.find((a) => a.staffId === CURRENT_STAFF_ID)
    const role = roles.find((r) => r.id === access?.roleId && r.isActive)
    const perms = new Set(role?.permissions ?? [])
    const can = (code: string) => perms.has(code)
    const allStations = can(ALL_STATIONS)
    const scoped = can(STATION_SCOPED)
    const assigned = new Set(access?.stationIds ?? [])
    const canUseStation = (stationId: string) =>
      !!stationId && (allStations || (scoped && assigned.has(stationId)))
    return { role, can, canUseStation, allStations }
  }, [roles, staffAccess])
}
