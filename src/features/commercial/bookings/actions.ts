import { format } from 'date-fns'
import { normalizeAwb } from '../data/awb'
import { type AwbRecord, type Booking, type Partner } from '../data/schema'
import { type CommercialState } from '../data/store'

/**
 * Store mutations for the Bookings page. Mirrors the legacy SQL side effects
 * on AWBNbrs (assign on save, release with status 6 on delete / removal).
 */

const today = () => format(new Date(), 'dd-MMM-yy')

/** Release AWBs no longer used by a booking (fAssigned=0, status 6). */
function release(awbs: AwbRecord[], numbers: string[]) {
  const set = new Set(numbers.map(normalizeAwb))
  return awbs.map((r) =>
    set.has(r.awb)
      ? { ...r, assigned: false, status: 6, usedBookingId: null }
      : r
  )
}

/** Upsert AWBNbrs rows for the AWBs of a booking. */
function assign(
  awbs: AwbRecord[],
  booking: Booking,
  partners: Partner[],
  updatedBy: string
) {
  const partner = partners.find(
    (p) => !p.deleted && p.companyName === booking.customerName
  )
  const next = [...awbs]
  for (const raw of booking.awbNbrs) {
    const awb = normalizeAwb(raw)
    const i = next.findIndex((r) => r.awb === awb)
    if (i >= 0) {
      next[i] = {
        ...next[i],
        assigned: true,
        status: booking.statusId,
        usedBookingId: booking.id,
        companyId: next[i].companyId ?? partner?.id ?? null,
        companyName: next[i].companyName || partner?.companyName || '',
        updatedBy,
      }
    } else {
      next.push({
        awb,
        dateGenerated: today(),
        assigned: true,
        companyId: partner?.id ?? null,
        companyName: partner?.companyName ?? '',
        status: booking.statusId,
        usedBookingId: booking.id,
        updatedBy,
      })
    }
  }
  return next
}

export const saveBooking =
  (booking: Booking, updatedBy: string) =>
  (s: CommercialState): Partial<CommercialState> => {
    const prev = s.bookings.find((b) => b.id === booking.id)
    const removed = prev
      ? prev.awbNbrs.filter(
          (a) =>
            !booking.awbNbrs.some((n) => normalizeAwb(n) === normalizeAwb(a))
        )
      : []
    return {
      bookings: prev
        ? s.bookings.map((b) => (b.id === booking.id ? booking : b))
        : [...s.bookings, booking],
      awbs: assign(release(s.awbs, removed), booking, s.partners, updatedBy),
    }
  }

export const deleteBooking =
  (id: number) =>
  (s: CommercialState): Partial<CommercialState> => {
    const b = s.bookings.find((x) => x.id === id)
    if (!b) return {}
    return {
      bookings: s.bookings.map((x) =>
        x.id === id ? { ...x, deleted: true } : x
      ),
      awbs: release(s.awbs, b.awbNbrs),
    }
  }

/** Confirm (check icon): status 3, and keep AWBNbrs in sync (legacy didn't). */
export const confirmBooking =
  (id: number) =>
  (s: CommercialState): Partial<CommercialState> => {
    const b = s.bookings.find((x) => x.id === id)
    if (!b) return {}
    const set = new Set(b.awbNbrs.map(normalizeAwb))
    return {
      bookings: s.bookings.map((x) =>
        x.id === id ? { ...x, statusId: 3 } : x
      ),
      awbs: s.awbs.map((r) =>
        set.has(r.awb) && r.usedBookingId === id ? { ...r, status: 3 } : r
      ),
    }
  }
