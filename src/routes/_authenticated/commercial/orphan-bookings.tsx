import { createFileRoute } from '@tanstack/react-router'
import { OrphanBookings } from '@/features/commercial/orphan-bookings'

export const Route = createFileRoute(
  '/_authenticated/commercial/orphan-bookings'
)({
  component: OrphanBookings,
})
