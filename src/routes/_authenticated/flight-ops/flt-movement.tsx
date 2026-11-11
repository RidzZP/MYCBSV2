import { createFileRoute } from '@tanstack/react-router'
import { FltMovement } from '@/features/flight-ops/flt-movement'

export const Route = createFileRoute('/_authenticated/flight-ops/flt-movement')(
  {
    component: FltMovement,
  }
)
