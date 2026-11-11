import { create } from 'zustand'
import { type Airport, initialAirports } from './airports'
import {
  initialRoutes,
  type OpListAccess,
  type OpListRoute,
} from './operation-lists'

/** Signed-in user's References permissions (legacy Session flags). */
export const referencesUser = {
  name: 'Demo User',
  /** Session("fOperationList"): 1 view, 2 approve, 3 admin */
  fOperationList: 3 as OpListAccess,
}

type ReferencesState = {
  airports: Airport[]
  routes: OpListRoute[]
}

type ReferencesStore = ReferencesState & {
  update: (fn: (s: ReferencesState) => Partial<ReferencesState>) => void
}

/** In-memory stand-in for AirportsDetails / ACOpListRoutes / ACRegOpLists. */
export const useReferencesStore = create<ReferencesStore>()((set) => ({
  airports: initialAirports,
  routes: initialRoutes,
  update: (fn) => set((s) => fn(s)),
}))
