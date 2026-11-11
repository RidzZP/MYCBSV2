import { createFileRoute } from '@tanstack/react-router'
import { MissingEodr } from '@/features/flight-ops/missing-eodr'

export const Route = createFileRoute('/_authenticated/flight-ops/missing-eodr')(
  {
    component: MissingEodr,
  }
)
