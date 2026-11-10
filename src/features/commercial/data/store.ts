import { create } from 'zustand'
import {
  initialAllotments,
  initialAwbHistory,
  initialAwbs,
  initialBookings,
  initialPartners,
} from './mock'
import {
  type Allotment,
  type AwbRecord,
  type AwbStatusEntry,
  type Booking,
  type Partner,
  type ShipmentRevenue,
} from './schema'

/**
 * In-memory stand-in for the Commercial tables so that changes made on one
 * page (e.g. a new booking) show up on the others during the session.
 * Replace with react-query + API calls when the backend is ready.
 */
export type CommercialState = {
  bookings: Booking[]
  partners: Partner[]
  awbs: AwbRecord[]
  allotments: Allotment[]
  shipmentRevenues: ShipmentRevenue[]
  awbHistory: AwbStatusEntry[]
}

type CommercialStore = CommercialState & {
  /** Immutable update: return the slices that changed. */
  update: (fn: (state: CommercialState) => Partial<CommercialState>) => void
}

export const useCommercialStore = create<CommercialStore>()((set) => ({
  bookings: initialBookings,
  partners: initialPartners,
  awbs: initialAwbs,
  allotments: initialAllotments,
  shipmentRevenues: [],
  awbHistory: initialAwbHistory,
  update: (fn) => set((state) => fn(state)),
}))
