import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  mockCrewMembers,
  mockMovementLegs,
  mockOdrRecords,
  mockCpdRecords,
  mockMvtLogs,
} from './mock'
import {
  type CpdRecord,
  type CrewMember,
  type FltMovementLeg,
  type MvtLog,
  type OdrRecord,
} from './schema'

type FlightOpsState = {
  legs: FltMovementLeg[]
  odrs: OdrRecord[]
  crews: CrewMember[]
  cpdRecords: CpdRecord[]
  mvtLogs: MvtLog[]

  // Action methods
  updateLeg: (id: number, patch: Partial<FltMovementLeg>) => void
  toggleOdrExceed: (odrNumber: string) => void
  toggleOdrRhm: (odrNumber: string) => void
  toggleOdrApproval: (odrNumber: string) => void
  toggleOdrChecked: (odrNumber: string) => void
  addOdr: (odr: OdrRecord) => void
  addLeg: (leg: FltMovementLeg) => void
  addMvtLog: (log: Omit<MvtLog, 'id'>) => void
  setMvtLogStatus: (id: number, status: MvtLog['status'], at: string) => void
}

export const useFlightOpsStore = create<FlightOpsState>()(
  persist(
    (set) => ({
      legs: mockMovementLegs,
      odrs: mockOdrRecords,
      crews: mockCrewMembers,
      cpdRecords: mockCpdRecords,
      mvtLogs: mockMvtLogs,

      updateLeg: (id, patch) =>
        set((state) => ({
          legs: state.legs.map((leg) =>
            leg.id === id ? { ...leg, ...patch } : leg
          ),
        })),

      toggleOdrExceed: (odrNumber) =>
        set((state) => ({
          odrs: state.odrs.map((o) =>
            o.odrNumber === odrNumber
              ? { ...o, isExceedDutyHour: !o.isExceedDutyHour }
              : o
          ),
        })),

      toggleOdrRhm: (odrNumber) =>
        set((state) => ({
          odrs: state.odrs.map((o) =>
            o.odrNumber === odrNumber ? { ...o, isRhm: !o.isRhm } : o
          ),
        })),

      toggleOdrApproval: (odrNumber) =>
        set((state) => ({
          odrs: state.odrs.map((o) =>
            o.odrNumber === odrNumber ? { ...o, isApproved: !o.isApproved } : o
          ),
        })),

      toggleOdrChecked: (odrNumber) =>
        set((state) => ({
          odrs: state.odrs.map((o) =>
            o.odrNumber === odrNumber ? { ...o, isChecked: !o.isChecked } : o
          ),
        })),

      addOdr: (odr) =>
        set((state) => ({
          odrs: [odr, ...state.odrs],
        })),

      addLeg: (leg) => set((state) => ({ legs: [...state.legs, leg] })),

      addMvtLog: (log) =>
        set((state) => ({
          mvtLogs: [
            {
              ...log,
              id: Math.max(0, ...state.mvtLogs.map((l) => l.id)) + 1,
            },
            ...state.mvtLogs,
          ],
        })),

      setMvtLogStatus: (id, status, at) =>
        set((state) => ({
          mvtLogs: state.mvtLogs.map((l) =>
            l.id === id ? { ...l, status, at } : l
          ),
        })),
    }),
    {
      name: 'flight-ops-storage',
    }
  )
)
