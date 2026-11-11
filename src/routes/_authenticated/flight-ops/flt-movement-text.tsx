import { createFileRoute } from '@tanstack/react-router'
import { FltMovementText } from '@/features/flight-ops/flt-movement-text'

export const Route = createFileRoute(
  '/_authenticated/flight-ops/flt-movement-text'
)({
  component: FltMovementText,
})
