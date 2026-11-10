import { createFileRoute } from '@tanstack/react-router'
import { RequestForFlight } from '@/features/flight-sked/request-for-flight'

export const Route = createFileRoute('/_authenticated/flight-sked/request')({
  component: RequestForFlight,
})
