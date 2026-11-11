import { createFileRoute } from '@tanstack/react-router'
import { StationOpsHours } from '@/features/references/station-ops-hours'

export const Route = createFileRoute(
  '/_authenticated/references/station-ops-hours'
)({
  component: StationOpsHours,
})
