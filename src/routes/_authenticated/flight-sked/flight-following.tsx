import { createFileRoute } from '@tanstack/react-router'
import { FlightFollowing } from '@/features/flight-sked/flight-following'

export const Route = createFileRoute(
  '/_authenticated/flight-sked/flight-following'
)({
  component: FlightFollowing,
})
