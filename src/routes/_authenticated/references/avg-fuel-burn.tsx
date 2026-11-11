import { createFileRoute } from '@tanstack/react-router'
import { AvgFuelBurn } from '@/features/references/avg-fuel-burn'

export const Route = createFileRoute(
  '/_authenticated/references/avg-fuel-burn'
)({
  component: AvgFuelBurn,
})
