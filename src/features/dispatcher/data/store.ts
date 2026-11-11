import { create } from 'zustand'
import { DEFAULT_MAX_DUTY_HOURS } from './logic'
import {
  initialAssignments,
  initialDrivers,
  initialReports,
  initialSchedules,
  initialUnits,
} from './mock'
import {
  type DailyReport,
  type DispatcherSettings,
  type Driver,
  type DriverUnitAssignment,
  type Schedule,
  type Unit,
} from './types'

/**
 * In-memory stand-in for the Transport* tables so the Dispatcher pages share
 * changes (e.g. a schedule saved here shows on Driver Monitor). Replace with
 * react-query + API calls when the backend is connected.
 */
export type DispatcherState = {
  units: Unit[]
  drivers: Driver[]
  assignments: DriverUnitAssignment[]
  schedules: Schedule[]
  reports: DailyReport[]
  settings: DispatcherSettings
}

type DispatcherStore = DispatcherState & {
  update: (fn: (state: DispatcherState) => Partial<DispatcherState>) => void
}

export const useDispatcherStore = create<DispatcherStore>()((set) => ({
  units: initialUnits,
  drivers: initialDrivers,
  assignments: initialAssignments,
  schedules: initialSchedules,
  reports: initialReports,
  settings: {
    maxDutyHours: DEFAULT_MAX_DUTY_HOURS,
    updatedAt: null,
    updatedBy: null,
  },
  update: (fn) => set((state) => fn(state)),
}))
